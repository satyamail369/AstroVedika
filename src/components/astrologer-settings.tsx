"use client";

import { useActionState, useState, useTransition } from "react";
import { addAvailability, removeAvailability, toggleAvailability, updateAstrologerProfile } from "@/app/astrologer/actions";

type Availability = { id: string; day_of_week: number; start_time: string; end_time: string };
const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function AstrologerSettings({ profile, availability }: {
  profile: { bio: string; qualifications: string[]; languages: string[]; experience_years: number; price_per_minute_paise: number; is_online: boolean };
  availability: Availability[];
}) {
  const [profileState, profileAction, profilePending] = useActionState(updateAstrologerProfile, {});
  const [availabilityState, availabilityAction, availabilityPending] = useActionState(addAvailability, {});
  const [online, setOnline] = useState(profile.is_online);
  const [statusError, setStatusError] = useState("");
  const [statusSuccess, setStatusSuccess] = useState("");
  const [statusPending, startStatusTransition] = useTransition();
  function changeOnline(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startStatusTransition(async () => {
      const result = await toggleAvailability({}, formData);
      setStatusError(result.error ?? "");
      setStatusSuccess(result.success ?? "");
      if (result.isOnline !== undefined) setOnline(result.isOnline);
    });
  }
  return <div className="astro-settings">
    <section className="dashboard-card">
      <div className="dashboard-section-heading"><h2>Profile and pricing</h2><span>Visible after approval</span></div>
      <form action={profileAction} className="application-form">
        <label>About your practice<textarea name="bio" defaultValue={profile.bio} required minLength={30} maxLength={5000} rows={4} /></label>
        <label>Qualifications <span>One per line</span><textarea name="qualifications" defaultValue={profile.qualifications.join("\n")} required rows={3} /></label>
        <div className="application-row"><label>Languages <input name="languages" defaultValue={profile.languages.join(", ")} required /></label><label>Years of experience <input name="experienceYears" type="number" defaultValue={profile.experience_years} min={0} max={80} required /></label></div>
        <label>Price per minute (₹)<input name="priceRupees" type="number" defaultValue={profile.price_per_minute_paise / 100} min={1} max={100000} required /></label>
        {profileState.error && <p className="form-message form-error" role="alert">{profileState.error}</p>}{profileState.success && <p className="form-message form-success" role="status">{profileState.success}</p>}
        <button className="button button-primary" disabled={profilePending} type="submit">{profilePending ? "Saving…" : "Save profile"}</button>
      </form>
    </section>
    <section className="dashboard-card">
      <div className="dashboard-section-heading"><h2>Your availability</h2><form onSubmit={changeOnline}><input name="isOnline" type="hidden" value={String(!online)} /><button className={`status-toggle ${online ? "toggle-online" : ""}`} disabled={statusPending} type="submit"><i /> {online ? "Online" : "Offline"} · change</button></form></div>
      {statusError && <p className="form-message form-error" role="alert">{statusError}</p>}{statusSuccess && <p className="form-message form-success" role="status">{statusSuccess}</p>}
      {!availability.length ? <p className="dashboard-lede">Add a weekly time window so customers can request consultations.</p> :
        <div className="availability-list">{availability.map((slot) => <AvailabilityItem key={slot.id} slot={slot} />)}</div>}
      <form action={availabilityAction} className="availability-form">
        <label>Day<select name="day">{days.map((day,index)=><option key={day} value={index}>{day}</option>)}</select></label>
        <label>From<input name="start" type="time" required /></label><label>Until<input name="end" type="time" required /></label>
        <button className="button button-outline" disabled={availabilityPending} type="submit">{availabilityPending ? "Adding…" : "Add hours"}</button>
      </form>
      {availabilityState.error && <p className="form-message form-error" role="alert">{availabilityState.error}</p>}{availabilityState.success && <p className="form-message form-success" role="status">{availabilityState.success}</p>}
    </section>
  </div>;
}

function AvailabilityItem({ slot }: { slot: Availability }) {
  const [state, action, pending] = useActionState(removeAvailability, {});
  return <div className="availability-item"><div className="availability-row"><span>{days[slot.day_of_week]}</span><span>{slot.start_time.slice(0,5)}–{slot.end_time.slice(0,5)} IST</span><form action={action}><input name="id" type="hidden" value={slot.id} /><button disabled={pending} aria-label={`Remove ${days[slot.day_of_week]} availability`} type="submit">Remove</button></form></div>{state.error && <p className="form-message form-error">{state.error}</p>}</div>;
}
