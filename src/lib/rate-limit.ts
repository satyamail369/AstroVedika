import "server-only";

import { createHash } from "node:crypto";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";

type AdminClient = NonNullable<ReturnType<typeof createSupabaseAdminClient>>;

export async function consumeRateLimit(
  admin: AdminClient,
  scope: string,
  userId: string,
  limit: number,
  windowSeconds: number,
) {
  const key = createHash("sha256").update(`${scope}:${userId}`).digest("hex");
  return admin.rpc("consume_api_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
}
