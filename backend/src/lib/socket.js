import express from "express";
import http from "http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import Redis from "ioredis";
import Message from "../models/message.model.js";
import { notificationQueue } from "./queue.js";

const app = express();
const server = http.createServer(app);

const allowedOrigin = process.env.FRONTEND_URL || "http://localhost:5173";

const io = new Server(server, {
    cors: {
        origin: [allowedOrigin],
        methods: ["GET", "POST"],
        credentials: true,
    },
});

// Connect Upstash Redis for multi-server Pub/Sub & shared online presence
const pubClient = new Redis(process.env.UPSTASH_REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
});
const subClient = pubClient.duplicate();

pubClient.on("connect", () => console.log("Connected to Upstash Redis"));
pubClient.on("error", (err) => console.error("Upstash Redis error:", err));

io.adapter(createAdapter(pubClient, subClient));

// Track disconnect timers in memory to prevent offline flicker on F5 refresh
const disconnectTimers = new Map();

// Kept for backwards compatibility with your existing message controller:
// Since every user joins a room named after their userId, returning userId
// routes io.to(receiverSocketId) to all active tabs/devices of that user.
function getReceiverSocketId(userId) {
    return userId ? userId.toString() : null;
}

io.on("connection", async (socket) => {
    const userId = socket.handshake.query.userId || socket.handshake.auth?.userId;

    if (userId) {
        // 1. Cancel pending offline broadcast if user just refreshed the page
        if (disconnectTimers.has(userId)) {
            clearTimeout(disconnectTimers.get(userId));
            disconnectTimers.delete(userId);
        }

        // 2. Join a permanent room matching userId (survives socket.id changes on reload)
        socket.join(userId.toString());

        // 3. Store online user in Redis & broadcast updated online list
        await pubClient.sadd("online_users", userId.toString());

        // 1. Find all undelivered ("sent") messages waiting for this user
        const undeliveredSenders = await Message.distinct("senderId", {
            receiverId: userId,
            status: "sent",
        });

        if (undeliveredSenders.length > 0) {
            // 2. Upgrade them to "delivered" in MongoDB
            await Message.updateMany(
                { receiverId: userId, status: "sent" },
                { $set: { status: "delivered" } }
            );

            // 3. Notify each online sender in real time so their single tick becomes a double tick
            undeliveredSenders.forEach((sId) => {
                io.to(sId.toString()).emit("messagesDelivered", {
                    receiverId: userId.toString(),
                });
            });
        }

        const onlineUsers = await pubClient.smembers("online_users");
        io.emit("getOnlineUsers", onlineUsers);
    }

    // Fast WebSocket path for instant text delivery (<10ms to receiver)
    socket.on("sendTextMessage", async ({ receiverId, text, clientId, senderName, replyTo }, callback) => {
        try {
            if (!userId || !receiverId || !text?.trim()) return;

            const isReceiverOnline = await pubClient.sismember("online_users", receiverId.toString());
            const initialStatus = isReceiverOnline ? "delivered" : "sent";

            const tempMessage = new Message({
                senderId: userId,
                receiverId,
                text: text.trim(),
                clientId,
                replyTo: replyTo || undefined,
                status: initialStatus,
                isRead: false,
                createdAt: new Date(),
            });

            // 1. Broadcast immediately to receiver before DB write completes
            if (isReceiverOnline) {
                io.to(receiverId.toString()).emit("newMessage", tempMessage);
            }

            // 2. Acknowledge back to sender immediately
            if (callback) callback({ success: true, message: tempMessage });

            // 3. Persist to MongoDB & invalidate Redis cache asynchronously
            await tempMessage.save();
            const cacheKey = `chat:${[userId.toString(), receiverId.toString()].sort().join(":")}`;
            await pubClient.del(cacheKey);

            if (!isReceiverOnline && notificationQueue) {
                try {
                    await notificationQueue.add(
                        "CHConnect-offline-alert",
                        {
                            senderId: userId.toString(),
                            receiverId: receiverId.toString(),
                            senderName: senderName || "Someone",
                        },
                        {
                            jobId: `alert_${userId.toString()}_${receiverId.toString()}`,
                            delay: 15000,
                            attempts: 3,
                            backoff: { type: "exponential", delay: 2000 },
                            removeOnComplete: true,
                            removeOnFail: 50,
                        }
                    );
                } catch (queueError) {
                    console.error("Failed to queue offline notification:", queueError.message);
                }
            }
        } catch (err) {
            console.error("Socket sendTextMessage error:", err);
            if (callback) callback({ success: false });
        }
    });

    // Toggle or update emoji reaction on a message
    socket.on("reactMessage", async ({ messageId, emoji, receiverId }) => {
        try {
            if (!userId || !messageId || !receiverId) return;
            const msg = await Message.findById(messageId);
            if (!msg) return;

            const existingIdx = msg.reactions.findIndex((r) => String(r.userId) === String(userId));
            if (existingIdx !== -1) {
                if (msg.reactions[existingIdx].emoji === emoji) {
                    msg.reactions.splice(existingIdx, 1);
                } else {
                    msg.reactions[existingIdx].emoji = emoji;
                }
            } else {
                msg.reactions.push({ userId, emoji });
            }
            await msg.save();

            const cacheKey = `chat:${[userId.toString(), receiverId.toString()].sort().join(":")}`;
            await pubClient.del(cacheKey);

            io.to(userId.toString()).emit("messageUpdated", msg);
            io.to(receiverId.toString()).emit("messageUpdated", msg);
        } catch (err) {
            console.error("Socket reactMessage error:", err);
        }
    });

    // Pin or unpin a message in the conversation
    socket.on("pinMessage", async ({ messageId, receiverId }) => {
        try {
            if (!userId || !messageId || !receiverId) return;
            const msg = await Message.findById(messageId);
            if (!msg) return;

            msg.isPinned = !msg.isPinned;
            await msg.save();

            const cacheKey = `chat:${[userId.toString(), receiverId.toString()].sort().join(":")}`;
            await pubClient.del(cacheKey);

            io.to(userId.toString()).emit("messageUpdated", msg);
            io.to(receiverId.toString()).emit("messageUpdated", msg);
        } catch (err) {
            console.error("Socket pinMessage error:", err);
        }
    });

    // Delete sender's own message for everyone
    socket.on("deleteMessage", async ({ messageId, receiverId }) => {
        try {
            if (!userId || !messageId || !receiverId) return;
            const msg = await Message.findOneAndDelete({ _id: messageId, senderId: userId });
            if (!msg) return;

            const cacheKey = `chat:${[userId.toString(), receiverId.toString()].sort().join(":")}`;
            await pubClient.del(cacheKey);

            io.to(userId.toString()).emit("messageDeleted", { messageId });
            io.to(receiverId.toString()).emit("messageDeleted", { messageId });
        } catch (err) {
            console.error("Socket deleteMessage error:", err);
        }
    });

    // Route typing events to receiver's personal userId room
    socket.on("typing", ({ receiverId }) => {
        if (receiverId) {
            io.to(receiverId.toString()).emit("typing", { senderId: userId });
        }
    });

    socket.on("stopTyping", ({ receiverId }) => {
        if (receiverId) {
            io.to(receiverId.toString()).emit("stopTyping", { senderId: userId });
        }
    });

    // Wait 3 seconds before marking offline so page reloads don't drop status/messages
    socket.on("disconnect", () => {
        if (!userId) return;

        const timer = setTimeout(async () => {
            // Check if user reconnected in this or another tab during the 3s window
            const activeSockets = await io.in(userId.toString()).fetchSockets();
            if (activeSockets.length === 0) {
                await pubClient.srem("online_users", userId.toString());
                const updatedUsers = await pubClient.smembers("online_users");
                io.emit("getOnlineUsers", updatedUsers);
            }
            disconnectTimers.delete(userId);
        }, 3000);

        disconnectTimers.set(userId, timer);
    });
});

export { app, server, io, getReceiverSocketId, pubClient };
