import { AuthForm } from "@/components/auth-form";

export default function LoginPage() {
  return <><span className="eyebrow">WELCOME BACK</span><h1>Good to see you again.</h1><p className="auth-description">Sign in to pick up where your journey left off.</p><AuthForm mode="login" /></>;
}
