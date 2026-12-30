import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import { io } from "socket.io-client";
import imageCompression from "browser-image-compression";
import toast from "react-hot-toast";

const BASE_URL = import.meta.env.DEV
    ? "http://localhost:3000"
    : import.meta.env.VITE_API_URL?.replace(/\/+$/, "");

export const useAuthStore = create((set, get) => ({
    authUser: null,
    isCheckingAuth: true,
    isUpdatingProfile: false,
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

    updateProfile: async ({ file, bio, fullName }) => {
        set({ isUpdatingProfile: true });
        try {
            const formData = new FormData();
            if (typeof bio === "string") formData.append("bio", bio);
            if (typeof fullName === "string") formData.append("fullName", fullName);

            if (file) {
                let imageToUpload = file;
                if (file.size > 200 * 1024) {
                    const compressed = await imageCompression(file, {
                        maxSizeMB: 0.2,
                        maxWidthOrHeight: 512,
                        useWebWorker: true,
                    });
                    imageToUpload = new File([compressed], file.name, { type: compressed.type });
                }
                formData.append("profilePic", imageToUpload);
            }

            const res = await axiosInstance.put("/auth/profile", formData);
            set({ authUser: res.data });
            toast.success("Profile updated");
            return true;
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to update profile");
            return false;
        } finally {
            set({ isUpdatingProfile: false });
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
