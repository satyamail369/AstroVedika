"use client";

import { useState } from "react";

type Application = { id: string; name: string; bio: string; experience: number; specializations: string[] };

export function AdminApprovalList({ applications }: { applications: Application[] }) {
  const [items, setItems] = useState(applications);
  const [error, setError] = useState("");

  async function decide(id: string, decision: "approved" | "rejected") {
    setError("");
    try {
      const response = await fetch(`/api/astrologers/${id}/approval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "The application could not be updated.");
        return;
      }
      setItems((current) => current.filter((item) => item.id !== id));
    } catch {
      setError("The application could not be updated. Check your connection and try again.");
    }
  }

  return <section className="admin-approvals"><h2>Astrologer applications <span>{items.length}</span></h2>
    {error && <p className="form-message form-error" role="alert">{error}</p>}
    {!items.length ? <p className="dashboard-empty compact">No applications are waiting for review.</p> :
      items.map((item) => <article className="application-card" key={item.id}>
        <div><h3>{item.name}</h3><span>{item.experience} years · {item.specializations.join(", ")}</span><p>{item.bio}</p></div>
        <div className="application-actions"><button className="button button-outline" onClick={() => decide(item.id, "rejected")} type="button">Reject</button><button className="button button-primary" onClick={() => decide(item.id, "approved")} type="button">Approve</button></div>
      </article>)}
  </section>;
}
