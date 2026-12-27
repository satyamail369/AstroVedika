import { redirect } from "next/navigation";
import Link from "next/link";
import { AstrologerApplicationForm } from "@/components/astrologer-application-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AstrologerApplyPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <main className="dashboard-page"><p>Supabase is not configured.</p></main>;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role === "astrologer") redirect("/astrologer/dashboard");
  if (profile?.role === "admin") redirect("/admin");
  const { data: specializations, error } = await supabase.from("specializations").select("id,name").order("name");
  return <main className="dashboard-page">
    <header className="dashboard-header"><Link href="/">✦ AstroVedika</Link><Link href="/dashboard">Customer dashboard</Link></header>
    <section className="application-panel"><span className="eyebrow">SHARE YOUR PRACTICE</span><h1>Become an AstroVedika astrologer.</h1><p className="dashboard-lede">Tell us about your experience and the guidance you offer. Applications are reviewed before profiles are published.</p>
      {error ? <p className="form-message form-error">We couldn&apos;t load the specialization list.</p> : <AstrologerApplicationForm specializations={specializations ?? []} />}
    </section>
  </main>;
}
