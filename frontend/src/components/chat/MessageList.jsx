import { Pin, X } from "lucide-react";
import useScrollToBottom from "../../hooks/useScrollToBottom";
import { MessageBubble } from "./MessageBubble";
import { NoConversationPlaceholder } from "./NoConversationPlaceholder";
import { useSelectedConversation } from "../../hooks/useSelectedConversation";
import { useChatStore } from "../../store/useChatStore";

export function MessageList() {
  const { activeConversation, activeConversationId } = useSelectedConversation();
  const hasMoreMessages = useChatStore((state) => state.hasMoreMessages);
  const isLoadingMore = useChatStore((state) => state.isLoadingMore);
  const loadOlderMessages = useChatStore((state) => state.loadOlderMessages);
  const pinMessage = useChatStore((state) => state.pinMessage);

  const lastMessageId = activeConversation?.messages.at(-1)?.id;
  const messagesScrollRef = useScrollToBottom(activeConversationId, lastMessageId);

  const pinnedMessage = activeConversation?.messages
    ? [...activeConversation.messages].reverse().find((m) => m.isPinned)
    : null;

  const handleLoadOlder = async () => {
    const container = messagesScrollRef.current;
    const previousHeight = container ? container.scrollHeight : 0;

    await loadOlderMessages(activeConversationId);

    requestAnimationFrame(() => {
      if (container) {
        container.scrollTop = container.scrollHeight - previousHeight;
      }
    });
  };

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      {activeConversation ? (
        <>
          {pinnedMessage ? (
            <div className="apple-glass z-10 flex shrink-0 items-center justify-between gap-2 border-b border-border/50 bg-surface/80 px-3.5 py-2 text-xs">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Pin className="size-3.5 shrink-0 text-accent" />
                <p className="truncate font-medium text-foreground/90">
                  {pinnedMessage.text || (pinnedMessage.imageUrl ? "📷 Pinned photo" : "📎 Pinned attachment")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => pinMessage(pinnedMessage.id)}
                title="Unpin message"
                aria-label="Unpin message"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-muted/20 hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : null}

          <div
            ref={messagesScrollRef}
            className="flex flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-2 py-3 sm:px-3 sm:py-4"
          >
            {hasMoreMessages && activeConversation.messages.length >= 50 && (
              <div className="mb-2 flex justify-center">
                <button
                  onClick={handleLoadOlder}
                  disabled={isLoadingMore}
                  className="rounded-full bg-base-300 px-3.5 py-1 text-xs font-medium transition hover:bg-base-200 disabled:opacity-50"
                >
                  {isLoadingMore ? "Loading..." : "Load older messages"}
                </button>
              </div>
            )}

            <p className="mb-3 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
              Today
            </p>
            {activeConversation.messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
          </div>
        </>
      ) : (
        <NoConversationPlaceholder />
      )}
    </div>
  );
}
