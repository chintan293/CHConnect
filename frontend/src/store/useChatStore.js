import { create } from "zustand";
import { persist } from "zustand/middleware";
import imageCompression from "browser-image-compression";

import { axiosInstance } from "../lib/axios";
import { useAuthStore } from "./useAuthStore";
import toast from "react-hot-toast";

export const useChatStore = create(
  persist(
    (set, get) => ({
      users: [],
      conversations: [],
      messages: [],
      selectedUser: null,
      isConversationsLoading: false,
      isUsersLoading: false,
      isMessagesLoading: false,
      activeConversationId: null,
      searchQuery: "",
      sidebarTab: "chats",
      composerText: "",
      isSoundEnabled: true,
      mediaUploadQuality: "standard",
      spellCheckEnabled: true,
      replaceEmojiEnabled: true,
      enterIsSend: true,
      desktopNotificationsEnabled: false,
      showNotificationPreviews: true,
      backgroundSyncEnabled: true,
      isSendingMedia: false,
      uploadProgress: 0,
      typingUsers: {},
      replyingTo: null,
      forwardingMessage: null,

      setUploadProgress: (uploadProgress) => set({ uploadProgress }),
      setReplyingTo: (replyingTo) => set({ replyingTo }),
      setForwardingMessage: (forwardingMessage) => set({ forwardingMessage }),

      getUsers: async () => {
        set({ isUsersLoading: true });
        try {
          const res = await axiosInstance.get("/messages/users");
          set((state) => ({
            users: res.data,
            selectedUser:
              state.selectedUser && res.data.some((user) => user._id === state.selectedUser._id)
                ? state.selectedUser
                : null,
          }));
        } catch (error) {
          console.log("Error in get Users", error.message);
        } finally {
          set({ isUsersLoading: false });
        }
      },

      getConversations: async () => {
        set({ isConversationsLoading: true });
        try {
          const res = await axiosInstance.get("/messages/conversations");
          set({ conversations: res.data });
        } catch (error) {
          console.log("Error in getConversations", error.message);
        } finally {
          set({ isConversationsLoading: false });
        }
      },

      // it's load more messages (scroll down)--modified
      hasMoreMessages: true,
      isLoadingMore: false,

      // Update your existing getMessages to reset hasMoreMessages:
      getMessages: async (userId) => {
        if (!userId) return;
        set({ isMessagesLoading: true, hasMoreMessages: true });
        try {
          const res = await axiosInstance.get(`/messages/${userId}?limit=50`);
          set({
            messages: res.data,
            hasMoreMessages: res.data.length === 50,
          });
          get().markMessagesAsRead(userId);
        } catch (error) {
          toast.error(error.response?.data?.message || "Failed to load messages");
        } finally {
          set({ isMessagesLoading: false });
        }
      },

      // Add this new action to prepend older messages without resetting the chat
      loadOlderMessages: async (userId) => {
        const { messages, isLoadingMore, hasMoreMessages } = get();
        if (!userId || isLoadingMore || !hasMoreMessages || messages.length === 0) return;

        const oldestMessage = messages[0];
        set({ isLoadingMore: true });

        try {
          const res = await axiosInstance.get(
            `/messages/${userId}?limit=50&before=${encodeURIComponent(oldestMessage.createdAt)}`
          );
          const olderMessages = res.data;

          set((state) => ({
            // Prepend older messages before current messages
            messages: [...olderMessages, ...state.messages],
            hasMoreMessages: olderMessages.length === 50,
          }));
        } catch (error) {
          toast.error("Failed to load older messages");
        } finally {
          set({ isLoadingMore: false });
        }
      },

      markMessagesAsRead: async (senderId) => {
        if (!senderId) return;
        try {
          await axiosInstance.put(`/messages/read/${senderId}`);
          set((state) => ({
            messages: state.messages.map((msg) =>
              String(msg.senderId) === String(senderId) ? { ...msg, isRead: true, status: "read" } : msg
            ),
          }));
        } catch (error) {
          console.log("Failed to mark messages as read", error);
        }
      },

      sendMessage: async (messageData, clientId = null) => {
        const { selectedUser } = get();
        if (!selectedUser) return false;

        const isFormData = messageData instanceof FormData;

        try {
          const res = await axiosInstance.post(`/messages/send/${selectedUser._id}`, messageData, {
            onUploadProgress: (progressEvent) => {
              if (isFormData && progressEvent.total) {
                const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                get().setUploadProgress(percentCompleted);
              }
            },
          });

          const savedMessage = res.data;

          set((state) => {
            let newMessages = [...state.messages];
            if (clientId) {
              const optIndex = newMessages.findIndex((msg) => msg.clientId === clientId);
              if (optIndex !== -1) {
                // Revoke temporary blob URL to free browser memory
                if (newMessages[optIndex].image?.startsWith("blob:")) {
                  URL.revokeObjectURL(newMessages[optIndex].image);
                }
                newMessages[optIndex] = savedMessage;
              } else {
                newMessages.push(savedMessage);
              }
            } else {
              const exists = newMessages.find((m) => m._id === savedMessage._id);
              if (!exists) newMessages.push(savedMessage);
            }
            return { messages: newMessages, composerText: "" };
          });
          get().getConversations();
          return true;
        } catch (error) {
          console.error("Failed to send message", error);
          toast.error(error.response?.data?.message || "Failed to send message");

          set((state) => {
            if (clientId) {
              return {
                messages: state.messages.map((msg) =>
                  msg.clientId === clientId ? { ...msg, status: "failed" } : msg
                ),
              };
            }
            return state;
          });

          return false;
        } finally {
          if (isFormData) get().setUploadProgress(0);
        }
      },

      reactToMessage: (messageId, emoji) => {
        const socket = useAuthStore.getState().socket;
        const receiverId = get().activeConversationId;
        if (socket && receiverId && messageId) {
          socket.emit("reactMessage", { messageId, emoji, receiverId });
        }
      },

      pinMessage: (messageId) => {
        const socket = useAuthStore.getState().socket;
        const receiverId = get().activeConversationId;
        if (socket && receiverId && messageId) {
          socket.emit("pinMessage", { messageId, receiverId });
        }
      },

      deleteMessage: (messageId) => {
        const socket = useAuthStore.getState().socket;
        const receiverId = get().activeConversationId;
        if (socket && receiverId && messageId) {
          socket.emit("deleteMessage", { messageId, receiverId });
        }
      },

      forwardMessageToUser: async (targetUserId, message) => {
        if (!targetUserId || !message) return;
        const authUser = useAuthStore.getState().authUser;
        const socket = useAuthStore.getState().socket;
        const clientId = `tmp_${Date.now()}_${Math.random()}`;

        try {
          if (message.text && socket?.connected) {
            socket.emit("sendTextMessage", {
              receiverId: targetUserId,
              text: message.text,
              clientId,
              senderName: authUser?.fullName,
            });
          } else {
            await axiosInstance.post(`/messages/send/${targetUserId}`, {
              text: message.text || "",
              image: message.imageUrl || "",
              clientId,
            });
          }
          toast.success("Message forwarded");
          set({ forwardingMessage: null });
          get().getConversations();
        } catch (error) {
          toast.error("Failed to forward message");
        }
      },

      sendTyping: (receiverId) => {
        const socket = useAuthStore.getState().socket;
        if (socket && receiverId) {
          socket.emit("typing", { receiverId });
        }
      },

      sendStopTyping: (receiverId) => {
        const socket = useAuthStore.getState().socket;
        if (socket && receiverId) {
          socket.emit("stopTyping", { receiverId });
        }
      },

      subscribeToMessages: (userId) => {
        if (!userId) return;

        const socket = useAuthStore.getState().socket;
        if (!socket) return;

        socket.off("newMessage");
        socket.off("typing");
        socket.off("stopTyping");
        socket.off("messagesRead");
        socket.off("messagesDelivered");
        socket.off("messageUpdated");
        socket.off("messageDeleted");

        socket.on("newMessage", (newMessage) => {
          if (String(newMessage.senderId) !== String(userId)) return;

          set((state) => {
            const exists = state.messages.some(
              (m) => m._id === newMessage._id || (m.clientId && m.clientId === newMessage.clientId)
            );
            if (exists) return state;
            return { messages: [...state.messages, newMessage] };
          });
          get().markMessagesAsRead(userId);
        });

        socket.on("messageUpdated", (updatedMsg) => {
          set((state) => ({
            messages: state.messages.map((m) =>
              String(m._id) === String(updatedMsg._id) ? updatedMsg : m
            ),
          }));
        });

        socket.on("messageDeleted", ({ messageId }) => {
          set((state) => ({
            messages: state.messages.filter((m) => String(m._id) !== String(messageId)),
          }));
        });

        socket.on("typing", ({ senderId }) => {
          set((state) => ({
            typingUsers: { ...state.typingUsers, [senderId]: true },
          }));
        });

        socket.on("stopTyping", ({ senderId }) => {
          set((state) => ({
            typingUsers: { ...state.typingUsers, [senderId]: false },
          }));
        });

        socket.on("messagesDelivered", ({ receiverId }) => {
          if (String(receiverId) === String(userId)) {
            set((state) => ({
              messages: state.messages.map((msg) =>
                msg.status === "sent" ? { ...msg, status: "delivered" } : msg
              ),
            }));
          }
        });

        socket.on("messagesRead", ({ readerId }) => {
          if (String(readerId) === String(userId)) {
            set((state) => ({
              messages: state.messages.map((msg) => ({ ...msg, isRead: true, status: "read" })),
            }));
          }
        });
      },

      unsubscribeFromMessages: () => {
        const socket = useAuthStore.getState().socket;
        socket?.off("newMessage");
        socket?.off("typing");
        socket?.off("stopTyping");
        socket?.off("messagesRead");
        socket?.off("messagesDelivered");
        socket?.off("messageUpdated");
        socket?.off("messageDeleted");
      },

      initGlobalListener: () => {
        const socket = useAuthStore.getState().socket;
        if (!socket) return;

        socket.off("newMessage", get()._handleGlobalNewMessage);
        socket.on("newMessage", get()._handleGlobalNewMessage);

        socket.off("connect", get()._handleSocketConnect);
        socket.on("connect", get()._handleSocketConnect);
      },

      _handleSocketConnect: () => {
        if (!get().backgroundSyncEnabled) return;
        get().getConversations();
        const activeId = get().activeConversationId;
        if (activeId) {
          get().getMessages(activeId);
        }
      },

      _handleGlobalNewMessage: (newMessage) => {
        get().getConversations();

        const {
          desktopNotificationsEnabled,
          showNotificationPreviews,
          activeConversationId,
          users,
        } = get();

        const isViewingOtherChat = String(activeConversationId) !== String(newMessage.senderId);
        if (
          desktopNotificationsEnabled &&
          (document.hidden || isViewingOtherChat) &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          const sender = users.find((u) => String(u._id) === String(newMessage.senderId));
          const title = sender?.fullName || "CHConnect";
          const body = showNotificationPreviews
            ? newMessage.text || (newMessage.image ? "Sent a photo" : "Sent an attachment")
            : "New message received";

          new Notification(title, { body });
        }
      },

      cleanupGlobalListener: () => {
        const socket = useAuthStore.getState().socket;
        if (socket) {
          socket.off("newMessage", get()._handleGlobalNewMessage);
          socket.off("connect", get()._handleSocketConnect);
        }
      },

      setSelectedUser: (selectedUser) => set({ selectedUser }),

      setActiveConversationId: (activeConversationId) => {
        set((state) => ({
          activeConversationId,
          selectedUser:
            state.users.find((user) => user._id === activeConversationId) ||
            state.conversations.find((user) => user._id === activeConversationId) ||
            null,
          messages: activeConversationId ? state.messages : [],
          replyingTo: null,
        }));
      },

      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setSidebarTab: (sidebarTab) => set({ sidebarTab }),
      setComposerText: (composerText) => set({ composerText }),
      setSoundEnabled: (isSoundEnabled) => set({ isSoundEnabled }),
      setMediaUploadQuality: (mediaUploadQuality) => set({ mediaUploadQuality }),
      setSpellCheckEnabled: (spellCheckEnabled) => set({ spellCheckEnabled }),
      setReplaceEmojiEnabled: (replaceEmojiEnabled) => set({ replaceEmojiEnabled }),
      setEnterIsSend: (enterIsSend) => set({ enterIsSend }),
      setDesktopNotificationsEnabled: (desktopNotificationsEnabled) =>
        set({ desktopNotificationsEnabled }),
      setShowNotificationPreviews: (showNotificationPreviews) => set({ showNotificationPreviews }),
      setBackgroundSyncEnabled: (backgroundSyncEnabled) => set({ backgroundSyncEnabled }),

      sendTextMessage: async (conversationId) => {
        const messageText = get().composerText.trim();
        if (!conversationId || !messageText) return false;

        const authUser = useAuthStore.getState().authUser;
        const socket = useAuthStore.getState().socket;
        const myId = authUser?._id;
        const clientId = `tmp_${Date.now()}_${Math.random()}`;
        const replyingTo = get().replyingTo;

        const replyPayload = replyingTo
          ? {
              messageId: replyingTo.id,
              text: replyingTo.text || (replyingTo.imageUrl ? "📷 Photo" : "📎 Attachment"),
              senderName:
                replyingTo.role === "me"
                  ? authUser?.fullName || "You"
                  : get().selectedUser?.fullName || "User",
            }
          : null;

        const optimisticMsg = {
          _id: clientId,
          clientId,
          senderId: myId,
          receiverId: conversationId,
          text: messageText,
          replyTo: replyPayload,
          status: "sending",
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          messages: [...state.messages, optimisticMsg],
          composerText: "",
          replyingTo: null,
        }));

        if (socket?.connected) {
          socket.emit(
            "sendTextMessage",
            {
              receiverId: conversationId,
              text: messageText,
              clientId,
              senderName: authUser?.fullName,
              replyTo: replyPayload,
            },
            (response) => {
              if (response?.success && response.message) {
                set((state) => ({
                  messages: state.messages.map((msg) =>
                    msg.clientId === clientId ? response.message : msg
                  ),
                }));
                get().getConversations();
              } else {
                set((state) => ({
                  messages: state.messages.map((msg) =>
                    msg.clientId === clientId ? { ...msg, status: "failed" } : msg
                  ),
                }));
              }
            }
          );
          return true;
        }

        return get().sendMessage({ text: messageText, clientId }, clientId);
      },

      sendMediaMessage: async ({ conversationId, file }) => {
        if (!conversationId || !file) return false;

        const clientId = `tmp_${Date.now()}_${Math.random()}`;
        const myId = useAuthStore.getState().authUser?._id;
        const isImage = file.type.startsWith("image/");

        let optimisticMsg = {
          _id: clientId,
          clientId,
          senderId: myId,
          receiverId: conversationId,
          status: "sending",
          createdAt: new Date().toISOString(),
        };

        // Match schema field name `image` so local blob preview renders immediately
        if (isImage) {
          optimisticMsg.image = URL.createObjectURL(file);
        } else {
          optimisticMsg.fileName = file.name;
          optimisticMsg.fileSize = file.size;
        }

        set((state) => ({
          messages: [...state.messages, optimisticMsg],
          isSendingMedia: true,
          uploadProgress: 0,
        }));

        try {
          let fileToUpload = file;
          const isHdQuality = get().mediaUploadQuality === "hd";
          const targetMaxMB = isHdQuality ? 1.5 : 0.25;
          const targetMaxDimension = isHdQuality ? 2048 : 1280;

          // Compress images on client side according to selected Media Upload Quality
          if (isImage && file.size > targetMaxMB * 1024 * 1024) {
            try {
              const compressed = await imageCompression(file, {
                maxSizeMB: targetMaxMB,
                maxWidthOrHeight: targetMaxDimension,
                useWebWorker: true,
              });
              fileToUpload = new File([compressed], file.name, { type: compressed.type });
            } catch (compErr) {
              console.warn("Image compression skipped, uploading original:", compErr);
            }
          }

          const formData = new FormData();
          formData.append("media", fileToUpload);
          formData.append("clientId", clientId);

          return await get().sendMessage(formData, clientId);
        } finally {
          set({ isSendingMedia: false });
        }
      },
    }),
    {
      name: "CHConnect-storage",
      partialize: (state) => ({
        isSoundEnabled: state.isSoundEnabled,
        mediaUploadQuality: state.mediaUploadQuality,
        spellCheckEnabled: state.spellCheckEnabled,
        replaceEmojiEnabled: state.replaceEmojiEnabled,
        enterIsSend: state.enterIsSend,
        desktopNotificationsEnabled: state.desktopNotificationsEnabled,
        showNotificationPreviews: state.showNotificationPreviews,
        backgroundSyncEnabled: state.backgroundSyncEnabled,
      }),
    },
  ),
);
