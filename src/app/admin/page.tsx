import { redirect } from "next/navigation";
import Link from "next/link";
import { AdminApprovalList } from "@/components/admin-approval-list";
import { AdminManagement } from "@/components/admin-management";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminDashboard() {
  const auth = await createSupabaseServerClient();
  if (!auth) return <main className="dashboard-page"><p>Supabase is not configured.</p></main>;
  const { data: { user } } = await auth.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await auth.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") redirect("/dashboard");
  const admin = createSupabaseAdminClient();
  if (!admin) return <main className="dashboard-page"><p>Admin database access is not configured.</p></main>;
  const [customers, astrologers, pending, bookings, active, revenue, recentCustomers, practitionerList, bookingList, reviews, commissionSetting] = await Promise.all([
    admin.from("profiles").select("*", { count: "exact", head: true }).eq("role", "customer"),
    admin.from("astrologers").select("*", { count: "exact", head: true }),
    admin.from("astrologers").select("id,experience_years,bio,profiles!astrologers_id_fkey(full_name),astrologer_specializations(specializations(name))").eq("approval_status", "pending"),
    admin.from("bookings").select("*", { count: "exact", head: true }),
    admin.from("bookings").select("*", { count: "exact", head: true }).in("status", ["requested", "accepted"]),
    admin.from("payments").select("amount_paise").eq("status", "paid"),
    admin.from("profiles").select("id,full_name,created_at").eq("role", "customer").order("created_at", { ascending: false }).limit(8),
    admin.from("astrologers").select("id,approval_status,is_online,profiles!astrologers_id_fkey(full_name)").order("created_at", { ascending: false }).limit(8),
    admin.from("bookings").select("id,status,scheduled_start,price_total_paise").order("created_at", { ascending: false }).limit(8),
    admin.from("reviews").select("id,rating,body,is_published").order("created_at", { ascending: false }).limit(8),
    admin.from("platform_settings").select("value").eq("key", "commission_basis_points").maybeSingle(),
  ]);
  if (customers.error || astrologers.error || pending.error || bookings.error || active.error || revenue.error || recentCustomers.error || practitionerList.error || bookingList.error || reviews.error || commissionSetting.error) {
    return <main className="dashboard-page"><div className="dashboard-empty"><p>We couldn&apos;t load all admin reports. Check the database configuration.</p></div></main>;
  }
  const applications = (pending.data ?? []).map((item) => {
    const profileData = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
    return {
      id: item.id,
      name: profileData?.full_name ?? "Applicant",
      bio: item.bio,
      experience: item.experience_years,
      specializations: item.astrologer_specializations.map((join) => {
        const specialty = Array.isArray(join.specializations) ? join.specializations[0] : join.specializations;
        return specialty?.name ?? "";
      }).filter(Boolean),
    };
  });
  const totalPaid = (revenue.data ?? []).reduce((total, payment) => total + payment.amount_paise, 0);
  const managementPractitioners = (practitionerList.data ?? []).map((item) => {
    const profileData = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
    return { id: item.id, name: profileData?.full_name ?? "Astrologer", approval_status: item.approval_status, is_online: item.is_online };
  });

  return <main className="dashboard-page">
    <header className="dashboard-header"><Link href="/" className="brand">✦ astro<span>vedika</span></Link><span>Administrator workspace</span></header>
    <div className="dashboard-content"><span className="eyebrow">PLATFORM OVERVIEW</span><h1>Admin dashboard</h1><p className="dashboard-lede">Review the marketplace and keep astrologer onboarding moving.</p>
      <div className="admin-metrics">
        <Metric label="Customers" value={customers.count ?? 0} /><Metric label="Astrologers" value={astrologers.count ?? 0} />
        <Metric label="Pending approvals" value={applications.length} /><Metric label="Active consultations" value={active.count ?? 0} />
        <Metric label="Total bookings" value={bookings.count ?? 0} /><Metric label="Payments collected" value={`₹${(totalPaid / 100).toLocaleString("en-IN")}`} />
      </div>
      <AdminApprovalList applications={applications} />
      <AdminManagement customers={recentCustomers.data ?? []} practitioners={managementPractitioners} bookings={bookingList.data ?? []} reviews={reviews.data ?? []} commission={typeof commissionSetting.data?.value === "number" ? commissionSetting.data.value : 1500} />
    </div>
  </main>;
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <article className="metric-card"><span>{label}</span><strong>{value}</strong></article>;
}
