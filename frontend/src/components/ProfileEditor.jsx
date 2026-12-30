import { useRef, useState } from "react";
import { Camera, Check, Loader2 } from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";

export function ProfileEditor() {
  const { authUser, isUpdatingProfile, updateProfile } = useAuthStore();
  const [bio, setBio] = useState(authUser?.bio || "");
  const [previewUrl, setPreviewUrl] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));

    // Upload immediately upon selecting from gallery
    await updateProfile({ file });
  };

  const handleSaveBio = async (e) => {
    e.preventDefault();
    await updateProfile({ bio });
  };

  return (
    <div className="flex flex-col items-center gap-5 p-4">
      {/* Clickable Profile Photo + Camera Badge */}
      <div className="relative">
        <img
          src={previewUrl || authUser?.profilePic || "/avatar-placeholder.png"}
          alt={authUser?.fullName}
          onClick={() => fileInputRef.current?.click()}
          className="h-24 w-24 cursor-pointer rounded-full object-cover ring-2 ring-border transition hover:opacity-90"
        />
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

      {/* Editable Bio Form */}
      <form onSubmit={handleSaveBio} className="flex w-full max-w-sm flex-col gap-2">
        <div className="flex items-center justify-between">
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
            className="flex-1 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-foreground outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={isUpdatingProfile || bio.trim() === (authUser?.bio || "")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            <Check className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}