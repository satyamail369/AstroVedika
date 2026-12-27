"use client";

import { useState } from "react";

type Booking = { id: string; scheduled_start: string; duration_minutes: number; status: string };
type Conversation = { id: string; booking_id: string };

export function BookingRequestList({ bookings, conversations }: { bookings: Booking[]; conversations: Conversation[] }) {
  const [items, setItems] = useState(bookings);
  const [error, setError] = useState("");
  const conversationByBooking = new Map(conversations.map((conversation) => [conversation.booking_id, conversation.id]));

  async function decide(id: string, decision: "accepted" | "rejected") {
    setError("");
    try {
      const response = await fetch(`/api/bookings/${id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "The booking could not be updated.");
        return;
      }
      setItems((current) => current.map((booking) => booking.id === id ? { ...booking, status: decision } : booking));
    } catch {
      setError("The booking could not be updated. Check your connection and try again.");
    }
  }

  return <section className="dashboard-card"><div className="dashboard-section-heading"><h2>Consultation requests</h2><span>{items.filter((item) => item.status === "requested").length} awaiting response</span></div>
    {error && <p className="form-message form-error" role="alert">{error}</p>}
    {!items.length ? <p className="dashboard-lede">Paid consultation requests will appear here.</p> :
      <div className="booking-history">{items.map((booking) => <article className="history-card" key={booking.id}>
        <div><span className={`status-pill status-${booking.status}`}>{booking.status}</span><p>{new Date(booking.scheduled_start).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} · {booking.duration_minutes} min</p></div>
        {booking.status === "requested" && <div className="application-actions"><button className="button button-outline" onClick={() => decide(booking.id, "rejected")} type="button">Decline</button><button className="button button-primary" onClick={() => decide(booking.id, "accepted")} type="button">Accept</button></div>}
        {conversationByBooking.has(booking.id) && <a className="button button-outline" href={`/conversations/${conversationByBooking.get(booking.id)}`}>Open conversation</a>}
      </article>)}</div>}
  </section>;
}
