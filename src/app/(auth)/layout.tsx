import Link from "next/link";
import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-decoration"><span>✦</span><i /><span>✧</span><i /><span>✦</span></div>
      <Link className="brand auth-brand" href="/"><span className="brand-symbol"><Sparkles size={18} /></span><span>astro<span>vedika</span></span></Link>
      <section className="auth-panel">{children}</section>
      <Link className="auth-back" href="/">← Back to AstroVedika</Link>
    </main>
  );
}
