import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import { hasImageKitConfig, uploadChatMedia } from "../lib/imagekit.js";
import { getReceiverSocketId, io, pubClient } from "../lib/socket.js";

// added - Helper to create a consistent Redis cache key for any 1-on-1 chat
const getChatCacheKey = (id1, id2) => {
  return `chat:${[id1.toString(), id2.toString()].sort().join(":")}`;
};

export async function getUsersForSidebar(req, res) {
  try {
    const loggedInUserId = req.user._id;

    const filteredUsers = await User.find({ _id: { $ne: loggedInUserId } }).select("-clerkId");

    res.status(200).json(filteredUsers);
  } catch (error) {
    console.error("Error in getUsersForSidebar:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
}

export async function getConversationsForSidebar(req, res) {
  try {
    const loggedInUserId = req.user._id;

    const conversations = await Message.aggregate([
      { $match: { $or: [{ senderId: loggedInUserId }, { receiverId: loggedInUserId }] } },
      {
        $group: {
          _id: { $cond: [{ $eq: ["$senderId", loggedInUserId] }, "$receiverId", "$senderId"] },
          lastMessageAt: { $max: "$createdAt" },
        },
      },
      { $sort: { lastMessageAt: -1 } },
      { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
      { $replaceRoot: { newRoot: { $first: "$user" } } },
      { $project: { clerkId: 0 } },
    ]);

    res.status(200).json(conversations);
  } catch (error) {
    console.error("Error in getConversationsForSidebar:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
}

export async function getMessages(req, res) {
  try {
    const { id: userToChatId } = req.params;
    const myId = req.user._id;
    const limit = parseInt(req.query.limit) || 50;
    const before = req.query.before; // Optional timestamp cursor for loading older messages

    const cacheKey = getChatCacheKey(myId, userToChatId);

    // 1. Serve latest 50 messages directly from Redis RAM on initial load / page refresh
    if (!before && pubClient) {
      const cached = await pubClient.get(cacheKey);
      if (cached) {
        return res.status(200).json(JSON.parse(cached));
      }
    }

    // 2. Fallback to paginated MongoDB query (uses your new compound indexes)
    const query = {
      $or: [
        { senderId: myId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: myId },
      ],
    };

    if (before) {
      query.createdAt = { $lt: new Date(before) };
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit);

    // Reverse back to chronological order (oldest -> newest) for UI
    const orderedMessages = messages.reverse();

    // Cache initial page in Redis for 5 minutes
    if (!before && pubClient) {
      await pubClient.set(cacheKey, JSON.stringify(orderedMessages), "EX", 300);
    }

    res.status(200).json(orderedMessages);
  } catch (error) {
    console.error("Error in getMessages:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
}

export async function sendMessage(req, res) {
  try {
    const { text, clientId } = req.body;
    const { id: receiverId } = req.params;
    const senderId = req.user._id;

    if (clientId) {
      const existingMessage = await Message.findOne({ clientId });
      if (existingMessage) {
        return res.status(200).json(existingMessage);
      }
    }

    let imageUrl;
    let videoUrl;
    let audioUrl;
    let fileUrl;
    let fileName;
    let fileSize;
    let mimeType;

    if (req.file) {
      if (!hasImageKitConfig()) {
        return res.status(400).json({ message: "Media upload is not configured on server" });
      }

      try {
        const url = await uploadChatMedia(req.file);

        const isImage = req.file.mimetype.startsWith("image/");
        const isVideo = req.file.mimetype.startsWith("video/");
        const isAudio = req.file.mimetype.startsWith("audio/");

        if (isVideo) {
          videoUrl = url;
        } else if (isAudio) {
          audioUrl = url;
        } else if (isImage) {
          imageUrl = url;
        } else {
          fileUrl = url;
        }

        fileName = req.file.originalname;
        fileSize = req.file.size;
        mimeType = req.file.mimetype;
      } catch (uploadErr) {
        console.error("Media upload error:", uploadErr);
        return res.status(400).json({ message: uploadErr.message || "Failed to upload media file" });
      }
    }

    // Check actual online status in Redis instead of trusting non-null room ID
    const isReceiverOnline = pubClient
      ? await pubClient.sismember("online_users", receiverId.toString())
      : false;
    const initialStatus = isReceiverOnline ? "delivered" : "sent";

    const newMessage = new Message({
      senderId,
      receiverId,
      text,
      image: imageUrl,
      video: videoUrl,
      audio: audioUrl,
      fileUrl,
      fileName,
      fileSize,
      mimeType,
      clientId,
      status: initialStatus,
      isRead: false,
    });

    await newMessage.save();

    // Added if
        // Inside sendMessage, right after `await newMessage.save();`:
    if (!isReceiverOnline && notificationQueue) {
      try {
        await notificationQueue.add(
          "CHConnect-offline-alert",
          {
            senderId: senderId.toString(),
            receiverId: receiverId.toString(),
            senderName: req.user.fullName || "Someone",
          },
          {
            jobId: `alert_${senderId.toString()}_${receiverId.toString()}`,
            delay: 15000,
            attempts: 3,
            backoff: { type: "exponential", delay: 2000 },
            removeOnComplete: true,
            removeOnFail: 50,
          }
        );
      } catch (queueError) {
        // Log queue issues without breaking message delivery
        console.error("Failed to queue offline notification:", queueError.message);
      }
    }


    // Invalidate chat cache so next refresh gets the new message
    if (pubClient) {
      await pubClient.del(getChatCacheKey(senderId, receiverId));
    }

    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("newMessage", newMessage);
    }

    res.status(201).json(newMessage);
  } catch (error) {
    console.error("========== SEND MESSAGE ERROR ==========");
    console.error(error);
    if (error.code === 11000 && error.keyPattern && error.keyPattern.clientId) {
      const existingMessage = await Message.findOne({ clientId: req.body.clientId });
      if (existingMessage) {
        return res.status(200).json(existingMessage);
      }
    }
    res.status(500).json({ message: "Internal server error" });
  }
}

export async function markMessagesAsRead(req, res) {
  try {
    const { id: senderId } = req.params;
    const receiverId = req.user._id;

    await Message.updateMany(
      { senderId, receiverId, isRead: false },
      { $set: { isRead: true, status: "read" } }
    );

    if (pubClient) {
      await pubClient.del(getChatCacheKey(senderId, receiverId));
    }

    const senderSocketId = getReceiverSocketId(senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit("messagesRead", { readerId: receiverId, senderId });
    }

    res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error in markMessagesAsRead:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
}
