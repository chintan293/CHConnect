import { useState } from "react";
import { Check, CheckCheck, FileIcon, Clock, AlertCircle, Download, X } from "lucide-react";
import { withTransform } from "../../lib/imagekit";
import { MessageVideo } from "./MessageVideo";
import { MessageAudio } from "./MessageAudio";

const IMAGE_TRANSFORM = "q-auto,w-640,f-auto";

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

  return (
    <div
      className={`animate-message-pop flex w-full py-0.5 ${
        isOwnMessage ? "justify-end" : "justify-start"
      }`}
    >
      <div
        className={`group relative max-w-[82%] transition-all duration-150 sm:max-w-[min(70%,28rem)] ${
          emojiOnly
            ? "bg-transparent px-1 py-0.5"
            : isOwnMessage
            ? "rounded-[20px] rounded-br-[5px] bg-accent px-3.5 py-2 text-[15px] leading-[1.4] text-accent-foreground shadow-sm"
            : "rounded-[20px] rounded-bl-[5px] border border-border/40 bg-surface/90 px-3.5 py-2 text-[15px] leading-[1.4] text-foreground shadow-xs backdrop-blur-md"
        }`}
      >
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
          <span>{message.time}</span>
          {isOwnMessage ? (
            <span className="inline-flex items-center">
              {status === "read" ? (
                <CheckCheck className="size-3.5 stroke-[2.5] text-sky-300" aria-label="Read" />
              ) : status === "delivered" ? (
                <CheckCheck className="size-3.5 stroke-[2] opacity-85" aria-label="Delivered" />
              ) : status === "sent" ? (
                <Check className="size-3.5 stroke-[2] opacity-75" aria-label="Sent" />
              ) : status === "sending" ? (
                <Clock className="size-3 stroke-[2] opacity-65" aria-label="Sending" />
              ) : status === "failed" ? (
                <AlertCircle className="size-3.5 stroke-[2] text-red-400" aria-label="Failed" />
              ) : null}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
