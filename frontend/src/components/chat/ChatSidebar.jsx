import { useState } from "react";
import { getInitials, useSelectedConversation } from "../../hooks/useSelectedConversation";
import { useAuthStore } from "../../store/useAuthStore";
import { useChatStore } from "../../store/useChatStore";
import { APP_NAME, AppLogo } from "../AppLogo";
import { ProfileEditor } from "../ProfileEditor";

import { SearchField, Tabs } from "@heroui/react";
import { ChevronUpIcon, MessageSquareIcon, UsersIcon, XIcon } from "lucide-react";
import { ConversationRow } from "./ConversationRow";

function mapUserForList(user, onlineUsers) {
  return {
    conversationId: user._id,
    id: user._id,
    name: user.fullName,
    avatarUrl: user.profilePic,
    initials: getInitials(user.fullName),
    isOnline: onlineUsers.includes(user._id),
    peer: {
      name: user.fullName,
      avatarUrl: user.profilePic,
      initials: getInitials(user.fullName),
      isOnline: onlineUsers.includes(user._id),
    },
  };
}

function ChatSidebar() {
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const conversations = useChatStore((state) => state.conversations);
  const users = useChatStore((state) => state.users);

  const searchQuery = useChatStore((state) => state.searchQuery);
  const setSearchQuery = useChatStore((state) => state.setSearchQuery);

  const sidebarTab = useChatStore((state) => state.sidebarTab);
  const setSidebarTab = useChatStore((state) => state.setSidebarTab);

  const setActiveConversationId = useChatStore((state) => state.setActiveConversationId);

  const onlineUsers = useAuthStore((state) => state.onlineUsers);
  const authUser = useAuthStore((state) => state.authUser);

  const { activeConversationId, isLargeScreen } = useSelectedConversation();

  const normalizedSearchQuery = searchQuery.trim().toLowerCase();

  const conversationUsers = conversations.map((user) => mapUserForList(user, onlineUsers));
  const allUsers = users.map((user) => mapUserForList(user, onlineUsers));

  const filteredConversations = normalizedSearchQuery
    ? conversationUsers.filter((conversation) =>
        conversation.peer.name.toLowerCase().includes(normalizedSearchQuery),
      )
    : conversationUsers;

  const filteredUsers = normalizedSearchQuery
    ? allUsers.filter((user) => user.name.toLowerCase().includes(normalizedSearchQuery))
    : allUsers;

  const userInitials = authUser?.fullName ? getInitials(authUser.fullName) : "ME";

  return (
    <aside
      className={`w-full shrink-0 flex-col overflow-hidden border-r border-border lg:w-72 ${
        !isLargeScreen && activeConversationId ? "hidden lg:flex" : "flex"
      }`}
    >
      {/* Clean Top Header — Both top-right icons removed */}
      <div className="shrink-0 border-b border-border px-3 pb-2.5 pt-3">
        <div className="flex items-center gap-2.5 px-1">
          <AppLogo size={32} className="size-8 shrink-0 rounded-[9px] sm:size-8.5" alt="" />
          <p className="flex-1 truncate text-lg font-bold tracking-tight sm:text-[22px]">
            {APP_NAME}
          </p>
        </div>
      </div>

      <Tabs
        selectedKey={sidebarTab}
        onSelectionChange={(key) => setSidebarTab(String(key))}
        variant="secondary"
        className="flex flex-1 flex-col overflow-y-auto"
      >
        <div className="shrink-0 border-b border-border px-3 pb-2 pt-2">
          <SearchField
            fullWidth
            variant="secondary"
            className="w-full"
            value={searchQuery}
            onChange={setSearchQuery}
          >
            <SearchField.Group className="rounded-xl">
              <SearchField.SearchIcon />
              <SearchField.Input placeholder="Search" />
              {searchQuery ? <SearchField.ClearButton /> : null}
            </SearchField.Group>
          </SearchField>
        </div>

        <Tabs.ListContainer className="shrink-0 border-b border-border px-2 pb-2 pt-1">
          <Tabs.List className="w-full gap-0.5">
            <Tabs.Tab id="chats" className="flex-1 justify-center gap-1.5">
              <MessageSquareIcon className="size-3.5 opacity-80" aria-hidden />
              Chats
            </Tabs.Tab>
            <Tabs.Tab id="users" className="flex-1 justify-center gap-1.5">
              <UsersIcon className="size-3.5 opacity-80" aria-hidden />
              Users
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>

        <Tabs.Panel
          id="chats"
          className="flex-1 overflow-x-hidden overflow-y-auto outline-none"
        >
          {filteredConversations.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">
              No conversations match your search.
            </p>
          ) : (
            filteredConversations.map((conversation) => (
              <ConversationRow
                key={conversation.id}
                user={conversation}
                selected={conversation.id === activeConversationId}
                onSelect={() => setActiveConversationId(conversation.id)}
              />
            ))
          )}
        </Tabs.Panel>

        <Tabs.Panel id="users" className="flex-1 overflow-x-hidden overflow-y-auto outline-none">
          {filteredUsers.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">No people match your search.</p>
          ) : (
            filteredUsers.map((user) => (
              <ConversationRow
                key={user.conversationId}
                user={user}
                selected={user.conversationId === activeConversationId}
                onSelect={() => setActiveConversationId(user.conversationId)}
              />
            ))
          )}
        </Tabs.Panel>
      </Tabs>

      {/* Bottom-Left Corner Profile Dock (Replaces top-right purple icon) */}
      <div className="shrink-0 border-t border-border/60 bg-surface/50 p-2.5 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setIsProfileOpen(true)}
          className="group flex w-full items-center gap-3 rounded-2xl border border-transparent bg-background/60 px-2.5 py-2 text-left transition-all hover:border-border/60 hover:bg-surface active:scale-[0.99]"
        >
          <div className="relative shrink-0">
            {authUser?.profilePic ? (
              <img
                src={authUser.profilePic}
                alt={authUser.fullName || "My Profile"}
                className="size-10 rounded-full object-cover ring-2 ring-accent/30 transition group-hover:ring-accent"
              />
            ) : (
              <div className="flex size-10 items-center justify-center rounded-full bg-accent/15 text-sm font-bold text-accent ring-2 ring-accent/20">
                {userInitials}
              </div>
            )}
            <span className="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">
              {authUser?.fullName || "My Account"}
            </p>
            <p className="truncate text-xs text-muted">
              {authUser?.bio || authUser?.email || "Manage profile & account"}
            </p>
          </div>

          <ChevronUpIcon className="size-4 shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:text-foreground" />
        </button>
      </div>

      {/* Unified Profile, Bio, Manage Account & Sign Out Sheet */}
      {isProfileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setIsProfileOpen(false)}
        >
          <div
            className="animate-message-pop w-full max-w-md rounded-3xl border border-border/60 bg-background p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Profile & Account
              </h2>
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                aria-label="Close profile panel"
                className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-surface"
              >
                <XIcon className="h-4 w-4 text-muted" />
              </button>
            </div>
            <ProfileEditor onClose={() => setIsProfileOpen(false)} />
          </div>
        </div>
      )}
    </aside>
  );
}
export default ChatSidebar;
