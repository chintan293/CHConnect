import { Queue, Worker } from "bullmq";
import Redis from "ioredis";
import nodemailer from "nodemailer";
import User from "../models/user.model.js";
import Message from "../models/message.model.js";

const connection = new Redis(process.env.UPSTASH_REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

export const notificationQueue = new Queue("CHConnect-offline-alerts", {
  connection,
});

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const notificationWorker = new Worker(
  "CHConnect-offline-alerts",
  async (job) => {
    const { senderId, receiverId, senderName } = job.data;

    // 1. WhatsApp Check: Did the receiver come back online during the 15s delay?
    const isNowOnline = await connection.sismember("online_users", receiverId);
    if (isNowOnline) {
      return; // User is active now—skip external notification
    }

    // 2. Count all unread messages from this sender (groups multiple rapid messages)
    const unreadMessages = await Message.find({
      senderId,
      receiverId,
      isRead: false,
    })
      .sort({ createdAt: -1 })
      .limit(5);

    if (unreadMessages.length === 0) {
      return; // Messages were already read—skip alert
    }

    const receiver = await User.findById(receiverId).select("email fullName");
    if (!receiver?.email) return;

    const latestMsg = unreadMessages[0];
    const latestPreview = latestMsg.text
      ? latestMsg.text.slice(0, 60)
      : latestMsg.image
      ? "📷 Sent a photo"
      : "📎 Sent an attachment";

    const countLabel =
      unreadMessages.length > 1
        ? `${unreadMessages.length} new messages from ${senderName}`
        : `New message from ${senderName}`;

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.log(
        `[BullMQ CHConnect Alert] To: ${receiver.email} | ${countLabel} | Latest: "${latestPreview}"`
      );
      return;
    }

    await transporter.sendMail({
      from: `"CHConnect" <${process.env.EMAIL_USER}>`,
      to: receiver.email,
      subject: countLabel,
      text: `Hi ${receiver.fullName},\n\nYou have ${countLabel.toLowerCase()}:\n"${latestPreview}"\n\nReply now: ${process.env.FRONTEND_URL}`,
    });
  },
  {
    connection,
    drainDelay: 30, // Keeps Upstash free-tier command usage minimal
  }
);

notificationWorker.on("failed", (job, err) => {
  console.error(`[BullMQ Worker] Job ${job?.id} failed:`, err.message);
});

export { notificationWorker };
