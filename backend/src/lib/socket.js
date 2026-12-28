import express from "express";
import http from "http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import Redis from "ioredis";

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
        const onlineUsers = await pubClient.smembers("online_users");
        io.emit("getOnlineUsers", onlineUsers);
    }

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

export { app, server, io, getReceiverSocketId , pubClient};
