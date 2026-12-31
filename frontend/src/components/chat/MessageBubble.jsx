import { useState } from "react";
import {
  Check,
  CheckCheck,
  FileIcon,
  Clock,
  AlertCircle,
  Download,
  X,
  Info,
  Reply,
  Copy,
  Forward,
  Pin,
  Trash2,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";
import { withTransform } from "../../lib/imagekit";
import { MessageVideo } from "./MessageVideo";
import { MessageAudio } from "./MessageAudio";
import { useChatStore } from "../../store/useChatStore";

const IMAGE_TRANSFORM = "q-auto,w-640,f-auto";
const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

// Detect messages containing only 1-3 emojis so they render large like iMessage/WhatsApp
function isEmojiOnly(text) {
  if (!text) return false;
  const trimmed = text.trim();
  const emojiRegex = /^(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|\s)+$/u;
  const segmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter() : null;
  const count = segmenter ? [...segmenter.segment(trimmed)].length : [...trimmed].length;
  return emojiRegex.test(trimmed) && count >= 1 && count <= 3;
}

export function MessageBubble({ message }) {
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);

  const users = useChatStore((state) => state.users);
  const reactToMessage = useChatStore((state) => state.reactToMessage);
  const pinMessage = useChatStore((state) => state.pinMessage);
  const deleteMessage = useChatStore((state) => state.deleteMessage);
  const setReplyingTo = useChatStore((state) => state.setReplyingTo);
  const forwardingMessage = useChatStore((state) => state.forwardingMessage);
  const setForwardingMessage = useChatStore((state) => state.setForwardingMessage);
  const forwardMessageToUser = useChatStore((state) => state.forwardMessageToUser);

  const isOwnMessage = message.role === "me";
  const hasImage = Boolean(message.imageUrl);
  const hasVideo = Boolean(message.videoUrl);
  const hasAudio = Boolean(message.audioUrl);
  const hasFile = Boolean(message.fileUrl) || Boolean(message.fileName && !hasImage && !hasVideo && !hasAudio);

  const status = message.status || (message.isRead ? "read" : "sent");
  const emojiOnly = !hasImage && !hasVideo && !hasAudio && !hasFile && isEmojiOnly(message.text);

  // Use raw blob URL during optimistic upload, ImageKit transform once saved
  const displayImageUrl =
    message.imageUrl?.startsWith("blob:")
      ? message.imageUrl
      : withTransform(message.imageUrl, IMAGE_TRANSFORM);

  const handleCopy = () => {
    if (message.text) {
      navigator.clipboard.writeText(message.text);
      toast.success("Copied to clipboard");
    }
    setShowActionMenu(false);
  };

  const isForwardModalOpen = forwardingMessage?.id === message.id;

  return (
    <>
      <div
        className={`animate-message-pop flex w-full py-0.5 ${
          isOwnMessage ? "justify-end" : "justify-start"
        } ${message.reactions?.length > 0 ? "mb-3" : ""}`}
      >
        <div
          onDoubleClick={() => setShowActionMenu(true)}
          title="Double-click for options"
          className={`group relative max-w-[82%] cursor-pointer transition-all duration-150 sm:max-w-[min(70%,28rem)] ${
            emojiOnly
              ? "bg-transparent px-1 py-0.5"
              : isOwnMessage
              ? "rounded-[20px] rounded-br-[5px] bg-accent px-3.5 py-2 text-[15px] leading-[1.4] text-accent-foreground shadow-sm"
              : "rounded-[20px] rounded-bl-[5px] border border-border/40 bg-surface/90 px-3.5 py-2 text-[15px] leading-[1.4] text-foreground shadow-xs backdrop-blur-md"
          }`}
        >
          {/* Quoted Reply Preview */}
          {message.replyTo?.text ? (
            <div
              className={`mb-1.5 rounded-xl border-l-3 px-2.5 py-1.5 text-xs ${
                isOwnMessage
                  ? "border-white/70 bg-black/15 text-accent-foreground/90"
                  : "border-accent bg-background/70 text-foreground/85"
              }`}
            >
              <p className="font-semibold">{message.replyTo.senderName}</p>
              <p className="truncate opacity-85">{message.replyTo.text}</p>
            </div>
          ) : null}

          {hasImage ? (
            <>
              <div className="relative mb-1.5 overflow-hidden rounded-2xl">
                <img
                  src={displayImageUrl}
                  alt="Attached photo"
                  onClick={() => setIsImageOpen(true)}
                  className={`max-h-56 w-full cursor-pointer object-cover transition-transform duration-200 hover:scale-[1.01] sm:max-h-64 ${
                    status === "sending" ? "opacity-75 blur-[1px]" : "opacity-100"
                  }`}
                />
              </div>
              {isImageOpen ? (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
                  onClick={() => setIsImageOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setIsImageOpen(false)}
                    aria-label="Close image preview"
                    className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                  >
                    <X className="h-5 w-5" />
                  </button>
                  <img
                    src={message.imageUrl}
                    alt="Full size view"
                    className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
                  />
                </div>
              ) : null}
            </>
          ) : null}

          {hasVideo ? <MessageVideo src={message.videoUrl} /> : null}

          {hasAudio ? <MessageAudio src={message.audioUrl} isOwnMessage={isOwnMessage} /> : null}

          {hasFile ? (
            <div className="mb-1.5 flex items-center gap-3 rounded-2xl border border-border/40 bg-background/60 p-3 backdrop-blur-xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                <FileIcon className="h-5 w-5" />
              </div>
              <div className="flex flex-1 flex-col overflow-hidden">
                <span className="truncate text-sm font-medium">{message.fileName || "Unknown file"}</span>
                <span className="text-xs text-muted">
                  {message.fileSize ? `${(message.fileSize / 1024 / 1024).toFixed(2)} MB` : "Unknown size"}
                </span>
              </div>
              {message.fileUrl ? (
                <a
                  href={message.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-muted/20"
                  download
                >
                  <Download className="h-4 w-4 text-foreground/80" />
                </a>
              ) : null}
            </div>
          ) : null}

          {message.text ? (
            <p
              className={`whitespace-pre-wrap wrap-break-word ${
                emojiOnly ? "text-4xl leading-tight tracking-normal select-none" : ""
              }`}
            >
              {message.text}
            </p>
          ) : null}

          <div
            className={`mt-1 flex items-center justify-end gap-1 text-[10.5px] font-medium tabular-nums ${
              emojiOnly
                ? "text-muted"
                : isOwnMessage
                ? "text-accent-foreground/75"
                : "text-muted"
            }`}
          >
            {message.isPinned ? <Pin className="size-3 opacity-80" /> : null}
            <span>{message.time}</span>
            {isOwnMessage ? (
              <span className="inline-flex items-center">
                {status === "read" ? (
                  <CheckCheck className="size-3.5 stroke-[2.5] text-sky-300" aria-label="Read" />
                ) : status === "delivered" ? (
                  <CheckCheck className="size-3.5 stroke-2 opacity-85" aria-label="Delivered" />
                ) : status === "sent" ? (
                  <Check className="size-3.5 stroke-2 opacity-75" aria-label="Sent" />
                ) : status === "sending" ? (
                  <Clock className="size-3 stroke-2 opacity-65" aria-label="Sending" />
                ) : status === "failed" ? (
                  <AlertCircle className="size-3.5 stroke-2 text-red-400" aria-label="Failed" />
                ) : null}
              </span>
            ) : null}
          </div>

          {/* Floating Reaction Badge */}
          {message.reactions?.length > 0 ? (
            <div
              onClick={() => setShowActionMenu(true)}
              className={`absolute -bottom-3 ${
                isOwnMessage ? "right-2" : "left-2"
              } flex items-center gap-0.5 rounded-full border border-border/60 bg-surface px-1.5 py-0.5 text-xs shadow-sm`}
            >
              {message.reactions.map((r, idx) => (
                <span key={idx}>{r.emoji}</span>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* WhatsApp-Style Double-Click Action Menu */}
      {showActionMenu ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={() => setShowActionMenu(false)}
        >
          <div
            className="animate-message-pop flex w-full max-w-65 flex-col gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Quick Emoji Reaction Bar */}
            <div className="flex items-center justify-between rounded-full border border-border/60 bg-surface/95 px-3 py-2 shadow-xl backdrop-blur-xl">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    reactToMessage(message.id, emoji);
                    setShowActionMenu(false);
                  }}
                  className="text-xl transition-transform hover:scale-125 active:scale-95"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Action Menu Options */}
            <div className="overflow-hidden rounded-2xl border border-border/60 bg-surface/95 py-1.5 text-sm font-medium text-foreground shadow-2xl backdrop-blur-xl">
              <button
                type="button"
                onClick={() => {
                  setShowActionMenu(false);
                  setShowInfoModal(true);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/15"
              >
                <Info className="size-4 text-muted" />
                <span>Message info</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReplyingTo(message);
                  setShowActionMenu(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/15"
              >
                <Reply className="size-4 text-muted" />
                <span>Reply</span>
              </button>

              {message.text ? (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/15"
                >
                  <Copy className="size-4 text-muted" />
                  <span>Copy</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setForwardingMessage(message);
                  setShowActionMenu(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/15"
              >
                <Forward className="size-4 text-muted" />
                <span>Forward</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  pinMessage(message.id);
                  setShowActionMenu(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/15"
              >
                <Pin className="size-4 text-muted" />
                <span>{message.isPinned ? "Unpin" : "Pin"}</span>
              </button>

              {isOwnMessage ? (
                <button
                  type="button"
                  onClick={() => {
                    deleteMessage(message.id);
                    setShowActionMenu(false);
                  }}
                  className="mt-1 flex w-full items-center gap-3 border-t border-border/50 px-4 py-2.5 text-left text-red-500 hover:bg-red-500/10"
                >
                  <Trash2 className="size-4" />
                  <span>Delete</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Message Info Modal */}
      {showInfoModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setShowInfoModal(false)}
        >
          <div
            className="animate-message-pop w-full max-w-xs rounded-3xl border border-border/60 bg-background p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-bold text-foreground">Message info</h4>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="rounded-full p-1 hover:bg-surface"
              >
                <X className="size-4 text-muted" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-surface/60 px-3 py-2">
                <span className="text-muted">Status</span>
                <span className="font-semibold capitalize text-foreground">{status}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-surface/60 px-3 py-2">
                <span className="text-muted">Sent at</span>
                <span className="font-medium text-foreground">{message.time}</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Forward Message Modal */}
      {isForwardModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setForwardingMessage(null)}
        >
          <div
            className="animate-message-pop w-full max-w-sm rounded-3xl border border-border/60 bg-background p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-bold text-foreground">Forward message to...</h4>
              <button
                type="button"
                onClick={() => setForwardingMessage(null)}
                className="rounded-full p-1 hover:bg-surface"
              >
                <X className="size-4 text-muted" />
              </button>
            </div>
            <div className="max-h-64 space-y-1.5 overflow-y-auto">
              {users.map((user) => (
                <button
                  key={user._id}
                  type="button"
                  onClick={() => forwardMessageToUser(user._id, message)}
                  className="flex w-full items-center justify-between rounded-2xl border border-border/40 bg-surface/50 px-3 py-2 text-left transition hover:bg-surface"
                >
                  <span className="truncate text-sm font-medium text-foreground">{user.fullName}</span>
                  <Send className="size-4 text-accent" />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
