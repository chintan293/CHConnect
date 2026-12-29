// import useScrollToBottom from "../../hooks/useScrollToBottom";
// import { MessageBubble } from "./MessageBubble";
// import { NoConversationPlaceholder } from "./NoConversationPlaceholder";
// import { useSelectedConversation } from "../../hooks/useSelectedConversation";

// export function MessageList() {
//   const { activeConversation, activeConversationId } = useSelectedConversation();

//   const lastMessageId = activeConversation?.messages.at(-1)?.id;
//   const messagesScrollRef = useScrollToBottom(activeConversationId, lastMessageId);

//   return (
//     <div className="relative flex flex-1 flex-col overflow-hidden">
//       {activeConversation ? (
//         <div
//           ref={messagesScrollRef}
//           className="flex flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-2 py-3 sm:px-3 sm:py-4"
//         >
//           <p className="mb-3 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
//             Today
//           </p>
//           {activeConversation.messages.map((message) => (
//             <MessageBubble key={message.id} message={message} />
//           ))}
//         </div>
//       ) : (
//         <NoConversationPlaceholder />
//       )}
//     </div>
//   );
// }

import useScrollToBottom from "../../hooks/useScrollToBottom";
import { MessageBubble } from "./MessageBubble";
import { NoConversationPlaceholder } from "./NoConversationPlaceholder";
import { useSelectedConversation } from "../../hooks/useSelectedConversation";
import { useChatStore } from "../../store/useChatStore";

export function MessageList() {
  const { activeConversation, activeConversationId } = useSelectedConversation();
  const { hasMoreMessages, isLoadingMore, loadOlderMessages } = useChatStore();

  const lastMessageId = activeConversation?.messages.at(-1)?.id;
  const messagesScrollRef = useScrollToBottom(activeConversationId, lastMessageId);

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
      ) : (
        <NoConversationPlaceholder />
      )}
    </div>
  );
}
