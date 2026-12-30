import { useState } from "react";
import { Avatar, Button } from "@heroui/react";
import { ChevronLeftIcon, InfoIcon, MailIcon, Volume2Icon, VolumeXIcon, XIcon } from "lucide-react";
import { AppLogo } from "../AppLogo";
import { AvatarWithOnlineIndicator } from "./AvatarWithOnlineIndicator";
import { ThemePresetPicker } from "../ThemePresetPicker";
import { ThemeToggle } from "../ThemeToggle";
import { useChatStore } from "../../store/useChatStore";
import { useSelectedConversation } from "../../hooks/useSelectedConversation";

export function ChatHeader() {
  const [isPeerProfileOpen, setIsPeerProfileOpen] = useState(false);

  const isSoundEnabled = useChatStore((state) => state.isSoundEnabled);
  const setActiveConversationId = useChatStore((state) => state.setActiveConversationId);
  const setSoundEnabled = useChatStore((state) => state.setSoundEnabled);

  const { activeConversation, isLargeScreen } = useSelectedConversation();
  const typingUsers = useChatStore((state) => state.typingUsers);
  const isTyping = activeConversation ? Boolean(typingUsers[activeConversation.id]) : false;

  const peer = activeConversation?.peer;

  return (
    <>
      <header className="apple-glass sticky top-0 z-10 flex shrink-0 flex-wrap items-center gap-1 border-b border-border/60 bg-background/80 px-1.5 py-1.5 sm:gap-2 sm:px-2 sm:py-2">
        {activeConversation && !isLargeScreen ? (
          <Button
            variant="ghost"
            size="sm"
            isIconOnly
            className="shrink-0"
            onPress={() => setActiveConversationId(null)}
          >
            <ChevronLeftIcon className="size-6" strokeWidth={2.25} />
          </Button>
        ) : null}

        {activeConversation ? (
          <button
            type="button"
            onClick={() => setIsPeerProfileOpen(true)}
            title="View profile & bio"
            className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-1.5 py-1 text-left transition hover:bg-surface/70 active:scale-[0.99]"
          >
            <AvatarWithOnlineIndicator isOnline={peer.isOnline ?? true}>
              <Avatar className="size-9 shrink-0 ring-1 ring-border/50 transition group-hover:ring-accent/60">
                <Avatar.Image alt={peer.name} src={peer.avatarUrl} />
                <Avatar.Fallback className="text-sm font-medium">
                  {peer.initials}
                </Avatar.Fallback>
              </Avatar>
            </AvatarWithOnlineIndicator>

            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold leading-tight group-hover:text-accent transition-colors">
                {peer.name}
              </p>
              <p className="truncate text-xs text-muted">
                {isTyping ? (
                  <span className="animate-pulse font-semibold text-emerald-500">typing...</span>
                ) : peer.isOnline ? (
                  <span className="font-medium text-success">Online</span>
                ) : (
                  "Offline"
                )}
              </p>
            </div>
          </button>
        ) : (
          <div className="flex flex-1 items-center gap-2.5 sm:text-left">
            <AppLogo size={36} className="rounded-[9px]" />
            <div className="flex-1 text-center sm:text-left">
              <p className="truncate text-[13px] font-medium text-muted">Select a conversation</p>
            </div>
          </div>
        )}

        <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-0.5 sm:gap-1">
          <div className="hidden min-[400px]:contents">
            <ThemePresetPicker />
          </div>

          <ThemeToggle />

          <Button
            variant="ghost"
            size="sm"
            isIconOnly
            className="shrink-0"
            aria-pressed={isSoundEnabled}
            onPress={() => setSoundEnabled(!isSoundEnabled)}
          >
            {isSoundEnabled ? (
              <Volume2Icon className="size-5.5" strokeWidth={2} aria-hidden />
            ) : (
              <VolumeXIcon className="size-5.5" strokeWidth={2} aria-hidden />
            )}
          </Button>

          {activeConversation ? (
            <Button
              variant="ghost"
              size="sm"
              isIconOnly
              className="shrink-0"
              aria-label="Close chat"
              onPress={() => setActiveConversationId(null)}
            >
              <XIcon className="size-5.5" strokeWidth={2} aria-hidden />
            </Button>
          ) : null}
        </div>
      </header>

      {/* Peer Profile & Bio Modal (Shown when clicking peer's avatar or name) */}
      {isPeerProfileOpen && peer && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setIsPeerProfileOpen(false)}
        >
          <div
            className="animate-message-pop w-full max-w-sm rounded-3xl border border-border/60 bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setIsPeerProfileOpen(false)}
                aria-label="Close contact info"
                className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-surface"
              >
                <XIcon className="h-4 w-4 text-muted" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center">
              {peer.avatarUrl ? (
                <img
                  src={peer.avatarUrl}
                  alt={peer.name}
                  className="h-24 w-24 rounded-full object-cover ring-2 ring-accent/40 shadow-md"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-accent/15 text-2xl font-bold text-accent ring-2 ring-accent/30">
                  {peer.initials}
                </div>
              )}

              <h3 className="mt-3 text-lg font-bold tracking-tight text-foreground">
                {peer.name}
              </h3>

              <span
                className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  peer.isOnline
                    ? "bg-emerald-500/10 text-emerald-500"
                    : "bg-surface text-muted"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    peer.isOnline ? "bg-emerald-500" : "bg-muted"
                  }`}
                />
                {peer.isOnline ? "Online" : "Offline"}
              </span>

              <div className="mt-5 w-full space-y-3 rounded-2xl border border-border/50 bg-surface/60 p-4 text-left">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <InfoIcon className="h-3.5 w-3.5 text-accent" />
                    <span>About</span>
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-foreground">
                    {peer.bio || "Hey there! I am using CHConnect."}
                  </p>
                </div>

                {peer.subtitle && (
                  <div className="border-t border-border/40 pt-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <MailIcon className="h-3.5 w-3.5 text-accent" />
                      <span>Email</span>
                    </p>
                    <p className="mt-0.5 truncate text-sm text-foreground/90">
                      {peer.subtitle}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
