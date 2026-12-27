"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Specialization = { id: string; name: string };

export function AstrologerApplicationForm({ specializations }: { specializations: Specialization[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const payload = {
      fullName: String(form.get("fullName") ?? ""),
      bio: String(form.get("bio") ?? ""),
      qualifications: String(form.get("qualifications") ?? "").split("\n").map((item) => item.trim()).filter(Boolean),
      languages: String(form.get("languages") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
      specializations: form.getAll("specializations").map(String),
      experienceYears: Number(form.get("experienceYears")),
      priceRupees: Number(form.get("priceRupees")),
    };
    try {
      const response = await fetch("/api/astrologers/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Your application could not be submitted.");
        return;
      }
      router.push("/astrologer/dashboard");
    } catch {
      setError("We couldn't submit your application. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="application-form" onSubmit={submit}>
    <label>Full name<input name="fullName" autoComplete="name" required maxLength={100} /></label>
    <label>About your practice<textarea name="bio" required minLength={30} maxLength={5000} rows={4} /></label>
    <label>Qualifications <span>One per line</span><textarea name="qualifications" required rows={3} /></label>
    <label>Languages <span>Separate with commas</span><input name="languages" required placeholder="English, Hindi" /></label>
    <fieldset><legend>Areas of expertise</legend>{specializations.map((item) => <label className="check-option" key={item.id}><input type="checkbox" name="specializations" value={item.id} />{item.name}</label>)}</fieldset>
    <div className="application-row"><label>Years of experience<input type="number" name="experienceYears" required min={0} max={80} defaultValue={1} /></label><label>Price per minute (₹)<input type="number" name="priceRupees" required min={1} max={100000} defaultValue={30} /></label></div>
    {error && <p className="form-message form-error" role="alert">{error}</p>}
    <button className="button button-primary auth-submit" disabled={busy} type="submit">{busy ? "Submitting…" : "Submit for review"}</button>
    <p className="booking-security">Your profile will only appear publicly after administrator approval.</p>
  </form>;
}
