import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { consumeRateLimit } from "@/lib/rate-limit";

const schema = z.object({
  fullName: z.string().trim().min(1).max(100),
  bio: z.string().trim().min(30).max(5000),
  qualifications: z.array(z.string().trim().min(2).max(120)).min(1).max(10),
  languages: z.array(z.string().trim().min(2).max(40)).min(1).max(10),
  specializations: z.array(z.string().uuid()).min(1).max(7),
  experienceYears: z.number().int().min(0).max(80),
  priceRupees: z.number().int().min(1).max(100000),
});

export async function POST(request: Request) {
  const auth = await createSupabaseServerClient();
  if (!auth) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in before applying." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check your application details." }, { status: 400 });
  const { data: profile, error: profileError } = await auth.from("profiles").select("role").eq("id", user.id).single();
  if (profileError || profile?.role !== "customer") return NextResponse.json({ error: "This account cannot submit an astrologer application." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Server database access is not configured." }, { status: 503 });
  const { data: withinLimit, error: rateLimitError } = await consumeRateLimit(admin, "astrologer-apply", user.id, 3, 3600);
  if (rateLimitError) return NextResponse.json({ error: "Application service is temporarily unavailable." }, { status: 503 });
  if (!withinLimit) return NextResponse.json({ error: "Too many applications. Please try again later." }, { status: 429 });

  const application = parsed.data;
  const { data: existing, error: existingError } = await admin.from("astrologers").select("id").eq("id", user.id).maybeSingle();
  if (existingError) return NextResponse.json({ error: "We couldn't check your application status." }, { status: 500 });
  if (existing) return NextResponse.json({ error: "An astrologer application already exists for this account." }, { status: 409 });

  const { error: astroError } = await admin.from("astrologers").insert({
    id: user.id,
    bio: application.bio,
    qualifications: application.qualifications,
    experience_years: application.experienceYears,
    languages: application.languages,
    price_per_minute_paise: application.priceRupees * 100,
    approval_status: "pending",
  });
  if (astroError) {
    console.error("Could not create astrologer application", astroError);
    return NextResponse.json({ error: "We couldn't save your application." }, { status: 500 });
  }
  const { error: specialtyError } = await admin.from("astrologer_specializations")
    .insert(application.specializations.map((specializationId) => ({ astrologer_id: user.id, specialization_id: specializationId })));
  if (specialtyError) {
    await admin.from("astrologers").delete().eq("id", user.id);
    return NextResponse.json({ error: "We couldn't save your selected specialties." }, { status: 500 });
  }
  const { error: roleError } = await admin.from("profiles").update({ role: "astrologer", full_name: application.fullName }).eq("id", user.id);
  if (roleError) {
    await admin.from("astrologers").delete().eq("id", user.id);
    return NextResponse.json({ error: "We couldn't finish setting up your account." }, { status: 500 });
  }
  return NextResponse.json({ status: "pending" }, { status: 201 });
}
