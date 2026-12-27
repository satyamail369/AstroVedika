"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function ProfilePhotoUpload({ avatarUrl, avatarPath }: { avatarUrl?: string; avatarPath: string | null }) {
  const router = useRouter();
  const [preview, setPreview] = useState(avatarUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function upload(file?: File) {
    setError("");
    setSuccess("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPG, PNG, or WebP image smaller than 5 MB.");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase Storage is not configured.");
      return;
    }
    setBusy(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        setError("Sign in again before uploading a photo.");
        return;
      }
      const extension = file.type.split("/")[1].replace("jpeg", "jpg");
      const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("astrologer-photos")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) {
        setError("We couldn't upload your photo. Please try again.");
        return;
      }
      const { error: profileError } = await supabase.from("astrologers")
        .update({ avatar_path: path }).eq("id", user.id);
      if (profileError) {
        await supabase.storage.from("astrologer-photos").remove([path]);
        setError("Your photo uploaded but could not be saved to your profile.");
        return;
      }
      if (avatarPath) await supabase.storage.from("astrologer-photos").remove([avatarPath]);
      setPreview(URL.createObjectURL(file));
      setSuccess("Profile photo updated.");
      router.refresh();
    } catch {
      setError("We couldn't upload your photo. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="photo-upload">
    <span className="eyebrow">PROFILE PHOTOGRAPH</span>
    <div className="photo-upload-content">
      <div className="photo-preview">{preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="Profile preview" src={preview} />
      ) : <span aria-hidden="true">✦</span>}</div>
      <label className="button button-outline photo-upload-button">{busy ? "Uploading…" : "Choose photo"}<input accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => void upload(event.target.files?.[0])} type="file" /></label>
      <span className="photo-hint">JPG, PNG or WebP · up to 5 MB</span>
    </div>
    {error && <p className="form-message form-error" role="alert">{error}</p>}{success && <p className="form-message form-success" role="status">{success}</p>}
  </section>;
}
