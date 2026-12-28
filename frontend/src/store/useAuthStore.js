import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import { io } from "socket.io-client";

const BASE_URL = import.meta.env.DEV
    ? "http://localhost:3000"
    : import.meta.env.VITE_API_URL?.replace(/\/+$/, "");

export const useAuthStore = create((set, get) => ({
    authUser: null,
    isCheckingAuth: true,
    onlineUsers: [],
    socket: null,

    checkAuth: async (getToken) => {
        set({ isCheckingAuth: true });

        try {
            const token = getToken ? await getToken() : null;
            const headers = token ? { Authorization: `Bearer ${token}` } : {};
            const res = await axiosInstance.get("/auth/check", { headers });
            set({ authUser: res.data });

            get().connectSocket(res.data);
        } catch (error) {
            console.error("Error in checkAuth:", error);
            set({ authUser: null });
        } finally {
            set({ isCheckingAuth: false });
        }
    },

    clearAuth: () => {
        set({ authUser: null, isCheckingAuth: false, onlineUsers: [] });
        get().disconnectSocket();
    },

    connectSocket: (user) => {
        if (!user?._id) return;

        // Prevent duplicate socket instances if one already exists
        const existingSocket = get().socket;
        if (existingSocket) {
            if (existingSocket.connected) return;
            existingSocket.disconnect();
        }

        const socket = io(BASE_URL, {
            query: { userId: user._id },
            auth: { userId: user._id },
            withCredentials: true,
            reconnection: true,
            reconnectionAttempts: 10,
            reconnectionDelay: 1000,
        });

        set({ socket });

        socket.on("getOnlineUsers", (userIds) => {
            set({ onlineUsers: userIds });
        });
    },

    disconnectSocket: () => {
        const socket = get().socket;
        if (socket) {
            socket.off("getOnlineUsers");
            socket.disconnect();
        }
        set({ socket: null });
    },
}));
