import Link from "next/link";

export const metadata = { title: "Privacy policy | AstroVedika" };

export default function PrivacyPage() {
  return <main className="legal-page"><header className="catalog-header"><Link href="/">✦ AstroVedika</Link><Link href="/terms">Terms</Link></header><article>
    <span className="eyebrow">YOUR PRIVACY</span><h1>Privacy policy</h1><p className="legal-updated">Initial MVP policy · 27 December 2026</p>
    <p>This initial policy describes how AstroVedika handles account and consultation information. Review it with qualified counsel before launching the service; update it to reflect your final operations and applicable Indian privacy requirements.</p>
    <h2>Information we collect</h2><p>When you register, we use your name and email address. You may optionally provide profile information such as a phone number, date of birth, and gender. Booking records contain consultation times, participants, prices, and status. Chat messages are stored so participants can view their consultation history.</p>
    <h2>How information is used</h2><p>We use this information to operate accounts, match customers with approved astrologers, manage bookings and support, process payments, and protect the platform. Supabase provides authentication, database, and storage infrastructure. Razorpay processes payments; AstroVedika does not store payment card details.</p>
    <h2>Who can access it</h2><p>Customers can access their own account and booking records. The assigned astrologer can access consultation details and private messages for their consultation. Authorized administrators can access platform records for operations and safety. Approved profile details are displayed publicly.</p>
    <h2>Retention and your choices</h2><p>Records are retained as needed to provide consultations, meet legal obligations, resolve disputes, and protect platform integrity. Contact <a href="mailto:privacy@astrovedika.in">privacy@astrovedika.in</a> to request access, correction, or deletion. Some records may need to be retained where required by law.</p>
    <h2>Contact</h2><p>Questions about this policy: <a href="mailto:privacy@astrovedika.in">privacy@astrovedika.in</a>.</p>
  </article></main>;
}
