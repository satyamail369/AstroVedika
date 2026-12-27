import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import Link from "next/link";
import { signOut } from "@/app/auth-actions";
import { CustomerProfileForm } from "@/components/customer-profile-form";

export default async function CustomerDashboard() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <DashboardMessage text="Supabase is not configured. Add your project URL and anon key to sign in." />;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile, error: profileError } = await supabase.from("profiles").select("full_name,role,phone,date_of_birth,gender").eq("id", user.id).single();
  if (profileError || !profile) return <DashboardMessage text="We couldn't load your profile. Please sign out and try again." />;
  if (profile.role === "admin") redirect("/admin");
  if (profile.role === "astrologer") redirect("/astrologer/dashboard");

  const { data: bookings, error } = await supabase.from("bookings")
    .select("id,scheduled_start,duration_minutes,status,price_total_paise,astrologer_id")
    .eq("customer_id", user.id).order("created_at", { ascending: false });
  if (error) return <DashboardMessage text="We couldn't load your consultation history." />;
  const { data: conversations } = await supabase.from("conversations").select("id,booking_id").eq("customer_id", user.id);
  const conversationByBooking = new Map((conversations ?? []).map((row) => [row.booking_id, row.id]));

  return (
    <main className="dashboard-page">
      <header className="dashboard-header"><Link href="/" className="brand">✦ astro<span>vedika</span></Link><div><Link href="/astrologer/apply">Become an astrologer</Link><form action={signOut}><button type="submit">Log out</button></form></div></header>
      <div className="dashboard-content"><span className="eyebrow">YOUR SPACE</span><h1>Welcome, {profile.full_name.split(" ")[0]}.</h1><p className="dashboard-lede">Your consultations and conversations, all in one place.</p>
        <CustomerProfileForm profile={profile} />
        <div className="dashboard-section-heading"><h2>Consultation history</h2><span>{bookings?.length ?? 0} total</span></div>
        {!bookings?.length ? <div className="dashboard-empty"><p>Your journey starts with a conversation.</p><Link className="button button-primary" href="/astrologers">Meet our astrologers</Link></div> :
          <div className="booking-history">{bookings.map((booking) => <article className="history-card" key={booking.id}>
            <div><span className={`status-pill status-${booking.status}`}>{booking.status.replaceAll("_", " ")}</span><p>{new Date(booking.scheduled_start).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} · {booking.duration_minutes} min</p></div>
            <strong>₹{(booking.price_total_paise / 100).toLocaleString("en-IN")}</strong>
            {conversationByBooking.has(booking.id) && <Link className="button button-outline" href={`/conversations/${conversationByBooking.get(booking.id)}`}>Open conversation</Link>}
          </article>)}</div>}
      </div>
    </main>
  );
}

function DashboardMessage({ text }: { text: string }) {
  return <main className="dashboard-page"><div className="dashboard-empty"><p>{text}</p><Link href="/">Back home</Link></div></main>;
}
