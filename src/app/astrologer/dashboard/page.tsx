import { redirect } from "next/navigation";
import Link from "next/link";
import { AstrologerSettings } from "@/components/astrologer-settings";
import { BookingRequestList } from "@/components/booking-request-list";
import { ProfilePhotoUpload } from "@/components/profile-photo-upload";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { z } from "zod";

const earningsSchema = z.object({
  gross_collected_paise: z.number(),
  commission_basis_points: z.number(),
  estimated_earnings_paise: z.number(),
});

export default async function AstrologerDashboard() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <main className="dashboard-page"><p>Supabase is not configured.</p></main>;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role,full_name").eq("id", user.id).single();
  if (profile?.role !== "astrologer") redirect("/dashboard");
  const [{ data: astrologer, error }, { data: availability, error: availabilityError }, { data: bookings, error: bookingsError }, { data: conversations, error: conversationsError }, earningsResult] = await Promise.all([
    supabase.from("astrologers").select("bio,qualifications,languages,experience_years,price_per_minute_paise,is_online,approval_status,avatar_path").eq("id", user.id).single(),
    supabase.from("astrologer_availability").select("id,day_of_week,start_time,end_time").eq("astrologer_id", user.id).order("day_of_week"),
    supabase.from("bookings").select("id,scheduled_start,duration_minutes,status").eq("astrologer_id", user.id).order("scheduled_start", { ascending: false }),
    supabase.from("conversations").select("id,booking_id").eq("astrologer_id", user.id),
    supabase.rpc("get_astrologer_earnings").single(),
  ]);
  const earnings = earningsSchema.safeParse(earningsResult.data).data;
  if (error || availabilityError || bookingsError || conversationsError || earningsResult.error || !astrologer || !earnings) return <main className="dashboard-page"><div className="dashboard-empty"><p>We couldn&apos;t load your astrologer dashboard.</p></div></main>;
  const admin = createSupabaseAdminClient();
  const { data: signedPhoto } = astrologer.avatar_path && admin
    ? await admin.storage.from("astrologer-photos").createSignedUrl(astrologer.avatar_path, 60 * 60)
    : { data: null };
  return <main className="dashboard-page">
    <header className="dashboard-header"><Link href="/" className="brand">✦ astro<span>vedika</span></Link><span>Astrologer workspace</span></header>
    <div className="dashboard-content"><span className="eyebrow">YOUR PRACTICE</span><h1>Welcome, {profile.full_name.split(" ")[0]}.</h1>
      {astrologer.approval_status !== "approved" && <div className="approval-notice"><b>Profile {astrologer.approval_status}</b><span>{astrologer.approval_status === "pending" ? "An administrator will review your profile before it is listed publicly." : "Your profile is not listed. Contact support if you believe this is a mistake."}</span></div>}
      {astrologer.approval_status === "approved" && <p className="dashboard-lede">Manage your profile, hours, and consultation requests.</p>}
      {astrologer.approval_status === "approved" && <div className="earnings-card"><span>Estimated earnings after platform commission</span><strong>₹{(earnings.estimated_earnings_paise / 100).toLocaleString("en-IN")}</strong><small>₹{(earnings.gross_collected_paise / 100).toLocaleString("en-IN")} collected · {(earnings.commission_basis_points / 100).toFixed(2)}% platform commission</small></div>}
      <ProfilePhotoUpload avatarPath={astrologer.avatar_path} avatarUrl={signedPhoto?.signedUrl} />
      <AstrologerSettings profile={astrologer} availability={availability ?? []} />
      {astrologer.approval_status === "approved" && <BookingRequestList bookings={bookings ?? []} conversations={conversations ?? []} />}
    </div>
  </main>;
}
