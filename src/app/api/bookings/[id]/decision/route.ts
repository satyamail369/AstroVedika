import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ decision: z.enum(["accepted", "rejected"]) });

export async function POST(request: Request, { params }: RouteContext<"/api/bookings/[id]/decision">) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to manage consultations." }, { status: 401 });
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid booking ID." }, { status: 400 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose accept or reject." }, { status: 400 });
  const { data, error } = await supabase.from("bookings").update({ status: parsed.data.decision })
    .eq("id", id).eq("astrologer_id", user.id).eq("status", "requested")
    .select("id,status").maybeSingle();
  if (error) return NextResponse.json({ error: "We couldn't update this consultation." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "This request is not available to your account." }, { status: 409 });
  return NextResponse.json({ status: data.status });
}
