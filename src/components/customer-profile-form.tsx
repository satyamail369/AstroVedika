"use client";

import { useActionState } from "react";
import { updateCustomerProfile } from "@/app/customer/actions";

type CustomerProfile = { full_name: string; phone: string | null; date_of_birth: string | null; gender: string | null };

export function CustomerProfileForm({ profile }: { profile: CustomerProfile }) {
  const [state, action, pending] = useActionState(updateCustomerProfile, {});
  return <section className="dashboard-card customer-profile">
    <h2>Your profile</h2><form action={action} className="application-form">
      <label>Full name<input name="fullName" defaultValue={profile.full_name} autoComplete="name" required maxLength={100} /></label>
      <label>Phone number (optional)<input name="phone" defaultValue={profile.phone ?? ""} autoComplete="tel" /></label>
      <div className="application-row"><label>Date of birth (optional)<input name="dateOfBirth" type="date" defaultValue={profile.date_of_birth ?? ""} /></label>
        <label>Gender (optional)<select name="gender" defaultValue={profile.gender ?? ""}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="non_binary">Non-binary</option><option value="prefer_not_to_say">Prefer not to say</option></select></label></div>
      {state.error && <p className="form-message form-error" role="alert">{state.error}</p>}{state.success && <p className="form-message form-success" role="status">{state.success}</p>}
      <button className="button button-outline" disabled={pending} type="submit">{pending ? "Saving…" : "Save profile"}</button>
    </form>
  </section>;
}
