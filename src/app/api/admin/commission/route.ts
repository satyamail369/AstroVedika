import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function PUT(request: Request) {
  const auth = await createSupabaseServerClient();
  if (!auth) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in as an administrator." }, { status: 401 });
  const { data: profile } = await auth.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  const parsed = z.object({ commissionBasisPoints: z.number().int().min(0).max(5000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Commission must be between 0% and 50%." }, { status: 400 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Server database access is not configured." }, { status: 503 });
  const { error } = await admin.from("platform_settings").upsert({
    key: "commission_basis_points",
    value: parsed.data.commissionBasisPoints,
  });
  if (error) return NextResponse.json({ error: "We couldn't save the commission setting." }, { status: 500 });
  return NextResponse.json({ commissionBasisPoints: parsed.data.commissionBasisPoints });
}
