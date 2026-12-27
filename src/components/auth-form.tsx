"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signIn, signUp } from "@/app/auth-actions";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const action = mode === "login" ? signIn : signUp;
  const [state, formAction, pending] = useActionState(action, {});
  const [oauthError, setOauthError] = useState("");

  async function googleSignIn() {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setOauthError("Google sign-in is not configured. Add your Supabase project settings.");
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setOauthError("Google sign-in could not be started. Please try again.");
  }

  return (
    <form action={formAction} className="auth-form">
      {mode === "signup" && <label>Full name<input autoComplete="name" name="fullName" required maxLength={100} placeholder="Your name" /></label>}
      <label>Email address<input autoComplete="email" name="email" type="email" required maxLength={254} placeholder="you@example.com" /></label>
      <label>Password<input autoComplete={mode === "login" ? "current-password" : "new-password"} name="password" type="password" required minLength={8} maxLength={128} placeholder="At least 8 characters" /></label>
      {state.error && <p className="form-message form-error" role="alert">{state.error}</p>}
      {state.success && <p className="form-message form-success" role="status">{state.success}</p>}
      {oauthError && <p className="form-message form-error" role="alert">{oauthError}</p>}
      <button className="button button-primary auth-submit" disabled={pending} type="submit">{pending ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
      <div className="auth-divider"><span>or</span></div>
      <button className="button google-button" onClick={googleSignIn} type="button">Continue with Google</button>
      <p className="auth-switch">{mode === "login" ? "New to AstroVedika?" : "Already have an account?"}{" "}
        <Link href={mode === "login" ? "/signup" : "/login"}>{mode === "login" ? "Create an account" : "Log in"}</Link>
      </p>
    </form>
  );
}
