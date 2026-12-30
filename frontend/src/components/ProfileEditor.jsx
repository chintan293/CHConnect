import { useRef, useState } from "react";
import { useClerk } from "@clerk/react";
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  ChevronRight,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Settings,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";
import { ThemeToggle } from "./ThemeToggle";
import { ThemePresetPicker } from "./ThemePresetPicker";

// Reusable sleek Apple-style toggle switch
function SettingSwitch({ checked, onChange, label, description }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description ? <p className="text-xs text-muted">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
          checked ? "bg-emerald-500" : "bg-zinc-600/40"
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? "translate-x-5.5" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export function ProfileEditor({ onClose }) {
  const { authUser, isUpdatingProfile, updateProfile } = useAuthStore();
  const { openUserProfile, signOut } = useClerk();

  const {
    isSoundEnabled,
    setSoundEnabled,
    mediaUploadQuality,
    setMediaUploadQuality,
    spellCheckEnabled,
    setSpellCheckEnabled,
    replaceEmojiEnabled,
    setReplaceEmojiEnabled,
    enterIsSend,
    setEnterIsSend,
    desktopNotificationsEnabled,
    setDesktopNotificationsEnabled,
    showNotificationPreviews,
    setShowNotificationPreviews,
    backgroundSyncEnabled,
    setBackgroundSyncEnabled,
  } = useChatStore();

  // "main" | "chats" | "notifications"
  const [activeView, setActiveView] = useState("main");
  const [bio, setBio] = useState(authUser?.bio || "");
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);

  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPreviewUrl(URL.createObjectURL(file));
    await updateProfile({ file });
  };

  const handleSaveBio = async (e) => {
    e.preventDefault();
    await updateProfile({ bio });
  };

  const handleManageAccount = () => {
    if (onClose) onClose();
    openUserProfile();
  };

  const handleToggleBrowserNotifications = async (nextVal) => {
    if (!nextVal) {
      setDesktopNotificationsEnabled(false);
      return;
    }
    if (!("Notification" in window)) {
      toast.error("Browser notifications are not supported on this device");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      setDesktopNotificationsEnabled(true);
      toast.success("Message notifications enabled");
    } else {
      setDesktopNotificationsEnabled(false);
      toast.error("Notification permission blocked in browser settings");
    }
  };

  const handleSendTestNotification = async () => {
    if (!("Notification" in window)) {
      toast.error("Notifications not supported in this browser");
      return;
    }
    let permission = Notification.permission;
    if (permission !== "granted") {
      permission = await Notification.requestPermission();
    }
    if (permission === "granted") {
      new Notification("CHConnect", {
        body: showNotificationPreviews
          ? "Test notification: Your messages are private by default."
          : "You have a new message",
      });
      toast.success("Test notification sent");
    } else {
      toast.error("Please allow notifications in your browser settings first");
    }
  };

  // ==================== VIEW 2: CHATS SETTINGS ====================
  if (activeView === "chats") {
    return (
      <div className="animate-message-pop flex flex-col gap-4 pt-1">
        <div className="flex items-center gap-2 border-b border-border/60 pb-2.5">
          <button
            type="button"
            onClick={() => setActiveView("main")}
            className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-surface"
          >
            <ArrowLeft className="h-4 w-4 text-foreground" />
          </button>
          <h3 className="text-base font-semibold text-foreground">Chats</h3>
        </div>

        {/* Display Section */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Display</p>
          <div className="flex items-center justify-between rounded-2xl border border-border/50 bg-surface/50 px-3.5 py-2">
            <div>
              <p className="text-sm font-medium text-foreground">Theme</p>
              <p className="text-xs text-muted">Light or dark appearance</p>
            </div>
            <ThemeToggle />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-border/50 bg-surface/50 px-3.5 py-2">
            <div>
              <p className="text-sm font-medium text-foreground">Default chat theme</p>
              <p className="text-xs text-muted">Accent & bubble color preset</p>
            </div>
            <ThemePresetPicker />
          </div>
        </div>

        {/* Chat Settings Section */}
        <div className="space-y-1 border-t border-border/60 pt-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">
            Chat settings
          </p>

          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium text-foreground">Media upload quality</p>
              <p className="text-xs text-muted">
                {mediaUploadQuality === "hd" ? "HD quality (faster on Wi-Fi)" : "Standard (data saver)"}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setMediaUploadQuality(mediaUploadQuality === "standard" ? "hd" : "standard")
              }
              className="rounded-xl border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground transition hover:bg-surface/80"
            >
              {mediaUploadQuality === "hd" ? "HD" : "Standard"}
            </button>
          </div>

          <SettingSwitch
            label="Spell check"
            description="Check spelling while typing"
            checked={spellCheckEnabled}
            onChange={setSpellCheckEnabled}
          />

          <SettingSwitch
            label="Replace text with emoji"
            description="Convert shortcuts like :) into 😊"
            checked={replaceEmojiEnabled}
            onChange={setReplaceEmojiEnabled}
          />

          <SettingSwitch
            label="Enter is send"
            description="Enter key will send your message"
            checked={enterIsSend}
            onChange={setEnterIsSend}
          />
        </div>
      </div>
    );
  }

  // ==================== VIEW 3: NOTIFICATIONS SETTINGS ====================
  if (activeView === "notifications") {
    return (
      <div className="animate-message-pop flex flex-col gap-4 pt-1">
        <div className="flex items-center gap-2 border-b border-border/60 pb-2.5">
          <button
            type="button"
            onClick={() => setActiveView("main")}
            className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-surface"
          >
            <ArrowLeft className="h-4 w-4 text-foreground" />
          </button>
          <h3 className="text-base font-semibold text-foreground">Notifications</h3>
        </div>

        <div className="divide-y divide-border/50">
          <SettingSwitch
            label="Messages"
            description={desktopNotificationsEnabled ? "On — Desktop alerts active" : "Off"}
            checked={desktopNotificationsEnabled}
            onChange={handleToggleBrowserNotifications}
          />

          <SettingSwitch
            label="Show previews"
            description="Preview message text inside message notifications"
            checked={showNotificationPreviews}
            onChange={setShowNotificationPreviews}
          />

          <SettingSwitch
            label="Play sound for messages"
            description="Play subtle sound when sending or receiving"
            checked={isSoundEnabled}
            onChange={setSoundEnabled}
          />

          <SettingSwitch
            label="Background sync"
            description="Get faster performance by syncing messages in the background"
            checked={backgroundSyncEnabled}
            onChange={setBackgroundSyncEnabled}
          />
        </div>

        <div className="flex items-center justify-between border-t border-border/60 pt-3">
          <span className="text-sm font-medium text-foreground">Send test notification</span>
          <button
            type="button"
            onClick={handleSendTestNotification}
            className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-4 py-1.5 text-xs font-semibold text-emerald-500 transition hover:bg-emerald-500/25"
          >
            Send
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-muted">
          To get notifications, make sure they&apos;re allowed in your browser and device settings.
        </p>
      </div>
    );
  }

  // ==================== VIEW 1: MAIN PROFILE & SETTINGS ====================
  return (
    <div className="flex flex-col items-center gap-4 pt-1">
      {/* Gallery Profile Photo Picker */}
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="relative">
          {previewUrl || authUser?.profilePic ? (
            <img
              src={previewUrl || authUser?.profilePic}
              alt={authUser?.fullName || "Profile"}
              onClick={() => fileInputRef.current?.click()}
              className="h-22 w-22 cursor-pointer rounded-full object-cover ring-2 ring-accent/40 transition hover:opacity-90"
            />
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex h-22 w-22 cursor-pointer items-center justify-center rounded-full bg-accent/15 text-2xl font-bold text-accent ring-2 ring-accent/30"
            >
              {authUser?.fullName?.[0]?.toUpperCase() || "U"}
            </div>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUpdatingProfile}
            aria-label="Change profile picture"
            className="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-md transition hover:scale-105 disabled:opacity-60"
          >
            {isUpdatingProfile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImagePick}
            className="hidden"
          />
        </div>

        <div>
          <h3 className="text-base font-bold text-foreground">{authUser?.fullName}</h3>
          <p className="mt-0.5 flex items-center justify-center gap-1.5 text-xs text-muted">
            <Mail className="h-3.5 w-3.5" />
            <span>{authUser?.email}</span>
          </p>
        </div>
      </div>

      {/* Editable Bio Input */}
      <form onSubmit={handleSaveBio} className="flex w-full flex-col gap-1.5">
        <div className="flex items-center justify-between px-1">
          <label className="text-xs font-medium text-muted">About / Bio</label>
          <span className="text-[11px] text-muted">{bio.length}/140</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            maxLength={140}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Write something about yourself..."
            className="flex-1 rounded-2xl border border-border bg-surface px-3.5 py-2 text-sm text-foreground outline-none transition focus:border-accent"
          />
          <button
            type="submit"
            disabled={isUpdatingProfile || bio.trim() === (authUser?.bio || "")}
            title="Save bio"
            className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            <Check className="h-4 w-4" />
          </button>
        </div>
      </form>

      {/* Navigation Options: Chats, Notifications, Manage Account & Sign Out */}
      <div className="w-full space-y-2 border-t border-border/60 pt-3">
        <button
          type="button"
          onClick={() => setActiveView("chats")}
          className="flex w-full items-center gap-3 rounded-2xl border border-border/50 bg-surface/60 px-4 py-2.5 text-left transition hover:bg-surface"
        >
          <MessageSquare className="h-4.5 w-4.5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">Chats</p>
            <p className="truncate text-xs text-muted">Theme, wallpaper, chat settings</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
        </button>

        <button
          type="button"
          onClick={() => setActiveView("notifications")}
          className="flex w-full items-center gap-3 rounded-2xl border border-border/50 bg-surface/60 px-4 py-2.5 text-left transition hover:bg-surface"
        >
          <Bell className="h-4.5 w-4.5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">Notifications</p>
            <p className="truncate text-xs text-muted">Messages, previews, sounds</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
        </button>

        <button
          type="button"
          onClick={handleManageAccount}
          className="flex w-full items-center gap-3 rounded-2xl border border-border/50 bg-surface/60 px-4 py-2.5 text-left transition hover:bg-surface"
        >
          <Settings className="h-4.5 w-4.5 shrink-0 text-muted" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">Manage account</p>
            <p className="truncate text-xs text-muted">Security, email & account info</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
        </button>

        <button
          type="button"
          onClick={() => signOut()}
          className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-500 transition hover:bg-red-500/15"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
}
