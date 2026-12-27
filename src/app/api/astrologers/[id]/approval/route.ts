import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ decision: z.enum(["approved", "rejected"]) });

export async function POST(request: Request, { params }: RouteContext<"/api/astrologers/[id]/approval">) {
  const { id } = await params;
  const auth = await createSupabaseServerClient();
  if (!auth) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in as an administrator." }, { status: 401 });
  const { data: profile } = await auth.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid astrologer ID." }, { status: 400 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose approve or reject." }, { status: 400 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Server database access is not configured." }, { status: 503 });
  const { data, error } = await admin.from("astrologers").update({ approval_status: parsed.data.decision })
    .eq("id", id).eq("approval_status", "pending").select("id").maybeSingle();
  if (error) return NextResponse.json({ error: "We couldn't update this application." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "This application is no longer pending." }, { status: 409 });
  return NextResponse.json({ status: parsed.data.decision });
}
