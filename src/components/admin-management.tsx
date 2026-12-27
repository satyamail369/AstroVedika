"use client";

import { useState } from "react";

type Review = { id: string; rating: number; body: string | null; is_published: boolean };
type Customer = { id: string; full_name: string; created_at: string };
type Practitioner = { id: string; name: string; approval_status: string; is_online: boolean };
type Booking = { id: string; status: string; scheduled_start: string; price_total_paise: number };

export function AdminManagement({ customers, practitioners, bookings, reviews, commission }: {
  customers: Customer[];
  practitioners: Practitioner[];
  bookings: Booking[];
  reviews: Review[];
  commission: number;
}) {
  const [reviewItems, setReviewItems] = useState(reviews);
  const [reviewMessage, setReviewMessage] = useState("");
  const [commissionPercent, setCommissionPercent] = useState((commission / 100).toString());
  const [commissionMessage, setCommissionMessage] = useState("");

  async function moderateReview(review: Review) {
    setReviewMessage("");
    try {
      const response = await fetch(`/api/admin/reviews/${review.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !review.is_published }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setReviewMessage(result.error ?? "Could not update the review.");
        return;
      }
      setReviewItems((current) => current.map((item) => item.id === review.id ? { ...item, is_published: !item.is_published } : item));
    } catch {
      setReviewMessage("Could not update the review. Check your connection.");
    }
  }

  async function saveCommission(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCommissionMessage("");
    const percent = Number(commissionPercent);
    if (!Number.isFinite(percent) || percent < 0 || percent > 50 || !Number.isInteger(percent * 100)) {
      setCommissionMessage("Enter a commission between 0 and 50%, up to two decimal places.");
      return;
    }
    try {
      const response = await fetch("/api/admin/commission", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commissionBasisPoints: Math.round(percent * 100) }),
      });
      const result = await response.json() as { error?: string };
      setCommissionMessage(response.ok ? "Commission saved." : result.error ?? "Could not save commission.");
    } catch {
      setCommissionMessage("Could not save commission. Check your connection.");
    }
  }

  return <section className="admin-management">
    <div className="management-grid">
      <article className="dashboard-card"><h2>Customer accounts</h2>{!customers.length ? <p className="dashboard-lede">No customer accounts yet.</p> : customers.map((customer) => <div className="management-row" key={customer.id}><b>{customer.full_name}</b><span>Joined {new Date(customer.created_at).toLocaleDateString("en-IN")}</span></div>)}</article>
      <article className="dashboard-card"><h2>Astrologer accounts</h2>{!practitioners.length ? <p className="dashboard-lede">No astrologer accounts yet.</p> : practitioners.map((astro) => <div className="management-row" key={astro.id}><b>{astro.name}</b><span>{astro.approval_status} · {astro.is_online ? "online" : "offline"}</span></div>)}</article>
      <article className="dashboard-card"><h2>Recent bookings</h2>{!bookings.length ? <p className="dashboard-lede">No bookings yet.</p> : bookings.map((booking) => <div className="management-row" key={booking.id}><b>{booking.status.replaceAll("_", " ")} · ₹{(booking.price_total_paise / 100).toLocaleString("en-IN")}</b><span>{new Date(booking.scheduled_start).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</span></div>)}</article>
      <article className="dashboard-card"><h2>Commission settings</h2><form className="commission-form" onSubmit={saveCommission}><label>Platform commission (%)<input type="number" min="0" max="50" step="0.01" value={commissionPercent} onChange={(event) => setCommissionPercent(event.target.value)} /></label><button className="button button-outline" type="submit">Save commission</button></form>{commissionMessage && <p className="form-message">{commissionMessage}</p>}</article>
    </div>
    <article className="dashboard-card review-management"><h2>Review moderation</h2>{reviewMessage && <p className="form-message form-error" role="alert">{reviewMessage}</p>}{!reviewItems.length ? <p className="dashboard-lede">No reviews to moderate.</p> : reviewItems.map((review) => <div className="management-row review-row" key={review.id}><span><b>{review.rating}/5</b> · {review.body || "No written comment"} · {review.is_published ? "published" : "hidden"}</span><button className="button button-outline" onClick={() => void moderateReview(review)} type="button">{review.is_published ? "Hide" : "Publish"}</button></div>)}</article>
  </section>;
}
