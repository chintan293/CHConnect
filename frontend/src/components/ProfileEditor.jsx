import { useRef, useState } from "react";
import { useClerk } from "@clerk/react";
import { Camera, Check, Loader2, LogOut, Mail, Settings } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";

export function ProfileEditor({ onClose }) {
  const { authUser, isUpdatingProfile, updateProfile } = useAuthStore();
  const { openUserProfile, signOut } = useClerk();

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
    openUserProfile(); // Opens Clerk's full account/security settings modal
  };

  return (
    <div className="flex flex-col items-center gap-5 pt-2">
      {/* Avatar Gallery Picker */}
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="relative">
          {previewUrl || authUser?.profilePic ? (
            <img
              src={previewUrl || authUser?.profilePic}
              alt={authUser?.fullName || "Profile"}
              onClick={() => fileInputRef.current?.click()}
              className="h-24 w-24 cursor-pointer rounded-full object-cover ring-2 ring-accent/40 transition hover:opacity-90"
            />
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex h-24 w-24 cursor-pointer items-center justify-center rounded-full bg-accent/15 text-2xl font-bold text-accent ring-2 ring-accent/30"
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
            className="flex-1 rounded-2xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none transition focus:border-accent"
          />
          <button
            type="submit"
            disabled={isUpdatingProfile || bio.trim() === (authUser?.bio || "")}
            title="Save bio"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            <Check className="h-4 w-4" />
          </button>
        </div>
      </form>

      {/* Account Actions Moved from Purple Clerk Menu */}
      <div className="w-full space-y-2 border-t border-border/60 pt-4">
        <button
          type="button"
          onClick={handleManageAccount}
          className="flex w-full items-center gap-3 rounded-2xl border border-border/50 bg-surface/60 px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-surface"
        >
          <Settings className="h-4 w-4 text-muted" />
          <span>Manage account</span>
        </button>

        <button
          type="button"
          onClick={() => signOut()}
          className="flex w-full items-center gap-3 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-500 transition hover:bg-red-500/15"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
}
