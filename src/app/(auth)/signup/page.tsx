import { AuthForm } from "@/components/auth-form";

export default function SignupPage() {
  return <><span className="eyebrow">BEGIN YOUR JOURNEY</span><h1>A little clarity starts here.</h1><p className="auth-description">Create an account to find thoughtful guidance, at your own pace.</p><AuthForm mode="signup" /></>;
}
