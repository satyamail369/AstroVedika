import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const bucket = "astrologer-photos";
const signedUrlLifetimeSeconds = 60 * 60 * 12;

export async function createAstrologerPhotoUrl(path: string | null | undefined) {
  if (!path) return undefined;
  const admin = createSupabaseAdminClient();
  if (!admin) return undefined;

  const { data, error } = await admin.storage
    .from(bucket)
    .createSignedUrl(path, signedUrlLifetimeSeconds);
  if (error) {
    console.error("Could not sign astrologer photo URL:", error.message);
    return undefined;
  }
  return data.signedUrl;
}
