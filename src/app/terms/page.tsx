import Link from "next/link";

export const metadata = { title: "Terms of service | AstroVedika" };

export default function TermsPage() {
  return <main className="legal-page"><header className="catalog-header"><Link href="/">✦ AstroVedika</Link><Link href="/privacy">Privacy</Link></header><article>
    <span className="eyebrow">A FEW GROUND RULES</span><h1>Terms of service</h1><p className="legal-updated">Initial MVP terms · 27 December 2026</p>
    <p>These draft terms describe the intended use of AstroVedika. Have qualified counsel review and finalize them before public launch.</p>
    <h2>The platform</h2><p>AstroVedika helps customers discover independent astrology practitioners and request paid consultations. Astrological readings are personal perspectives for general informational and reflective purposes. They are not medical, legal, financial, or mental-health advice, and no particular outcome is guaranteed.</p>
    <h2>Accounts and consultations</h2><p>Keep your account credentials private and provide accurate information. Astrologer profiles require administrator approval. Consultation requests are subject to an astrologer&apos;s response and published availability. Do not use the platform to harass, impersonate, or share unlawful material.</p>
    <h2>Payments</h2><p>Prices are shown in Indian rupees before checkout. Payments are processed by Razorpay. A booking is confirmed only after the server verifies the payment. Refund, cancellation, and dispute terms must be published before paid services are launched.</p>
    <h2>Contact</h2><p>Questions about these terms: <a href="mailto:hello@astrovedika.in">hello@astrovedika.in</a>.</p>
  </article></main>;
}
