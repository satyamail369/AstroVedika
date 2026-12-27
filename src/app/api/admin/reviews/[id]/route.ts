import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function PATCH(request: Request, { params }: RouteContext<"/api/admin/reviews/[id]">) {
  const { id } = await params;
  const auth = await createSupabaseServerClient();
  if (!auth) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in as an administrator." }, { status: 401 });
  const { data: profile } = await auth.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid review ID." }, { status: 400 });
  const parsed = z.object({ isPublished: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose whether to publish this review." }, { status: 400 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Server database access is not configured." }, { status: 503 });
  const { data, error } = await admin.from("reviews").update({ is_published: parsed.data.isPublished }).eq("id", id).select("id").maybeSingle();
  if (error) return NextResponse.json({ error: "We couldn't update this review." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Review not found." }, { status: 404 });
  return NextResponse.json({ isPublished: parsed.data.isPublished });
}
