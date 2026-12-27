import { ArrowDownRight, ArrowRight, BriefcaseBusiness, Heart, House, MoonStar, Search, Sparkles, Star, Sun, UsersRound, WandSparkles, Waves, Zap } from "lucide-react";
import Link from "next/link";
import { AstrologerDirectory } from "@/components/astrologer-directory";
import { getPublicAstrologers } from "@/lib/astrologers-data";
import { connection } from "next/server";

const categories = [
  { title: "Vedic astrology", icon: Sun, description: "Find clarity in your stars" },
  { title: "Tarot reading", icon: WandSparkles, description: "Listen to what lies within" },
  { title: "Numerology", icon: Sparkles, description: "Discover the power of numbers" },
  { title: "Love & relationships", icon: Heart, description: "Navigate matters of the heart" },
  { title: "Career guidance", icon: BriefcaseBusiness, description: "Make your next move count" },
  { title: "Vastu consultation", icon: House, description: "Bring balance to your spaces" },
];
const faqs = [
  ["How do online astrology consultations work?", "Choose an astrologer, review their expertise and availability, then book a private chat consultation from your account."],
  ["Can I choose an astrologer who speaks my language?", "Yes. Each astrologer profile lists the languages they support, so you can find someone you feel comfortable speaking with."],
  ["Are my conversations private?", "Consultations are designed to be private between you and your selected astrologer. Your account and consultation data are protected by access controls."],
];
const steps = [
  { number: "01", title: "Find your person", description: "Explore trusted astrologers by expertise, language, and what feels right for you.", icon: Search },
  { number: "02", title: "Book a conversation", description: "Choose a time and see your consultation price upfront. No surprises, ever.", icon: Zap },
  { number: "03", title: "Get a little clarity", description: "Connect privately and talk through what matters, at your own pace.", icon: Heart },
];

export default async function Home() {
  await connection();
  const catalog = await getPublicAstrologers();
  return (
    <main>
      <header className="site-header">
        <Link className="brand" href="/" aria-label="AstroVedika home"><span className="brand-symbol"><Sparkles size={18} /></span><span>astro<span>vedika</span></span></Link>
        <nav className="main-nav" aria-label="Main navigation"><a href="#astrologers">Astrologers</a><a href="#expertise">Our expertise</a><a href="#how-it-works">How it works</a></nav>
        <div className="header-actions"><Link className="login-link" href="/login">Log in</Link><Link className="button button-primary header-cta" href="/signup">Get started <ArrowRight size={15} /></Link></div>
      </header>

      <section className="hero">
        <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
        <div className="hero-copy">
          <span className="hero-label"><span /> YOUR JOURNEY, WITH A LITTLE MORE CLARITY</span>
          <h1>Discover your path<br />with <em>expert astrologers.</em></h1>
          <p>Thoughtful guidance for life&apos;s biggest questions. Connect with India&apos;s trusted astrologers, whenever you need a little perspective.</p>
          <div className="hero-actions"><a className="button button-primary hero-button" href="#astrologers">Find your astrologer <ArrowRight size={17} /></a><a className="how-link" href="#how-it-works"><span className="play-mark"><ArrowDownRight size={17} /></span> How it works</a></div>
          <div className="hero-proof">
            <div className="avatar-stack" aria-hidden="true"><span>A</span><span>R</span><span>M</span></div>
            <span><strong>Guidance that feels personal</strong> and at your own pace</span>
          </div>
        </div>
        <div className="hero-art" aria-label="Illustration of a night sky with a crescent moon">
          <div className="art-glow" /><div className="art-moon"><MoonStar size={125} strokeWidth={0.75} /></div><div className="art-ring ring-large" /><div className="art-ring ring-small" />
          <span className="star-point star-a">✦</span><span className="star-point star-b">✧</span><span className="star-point star-c">✦</span><span className="star-point star-d">✧</span>
          <div className="art-note"><span className="note-icon"><Sparkles size={16} /></span><span><b>A moment for you</b><small>Your stars have a story to tell</small></span></div>
        </div>
        <div className="hero-bottom"><span>ANCIENT WISDOM, A MORE HUMAN WAY</span><div className="hero-stats"><span><strong>7 ways</strong> to find guidance</span><i /><span><strong>One to one</strong> private conversations</span><i /><span><strong>Your pace</strong> your journey</span></div></div>
      </section>

      <section className="trust-strip" aria-label="Our values"><span><Star size={16} /> Carefully vetted astrologers</span><i /><span><UsersRound size={17} /> Guidance that feels personal</span><i /><span><Waves size={17} /> Private, at your own pace</span></section>
      {catalog.error && <p className="catalog-error" role="status">{catalog.error}</p>}
      {catalog.source === "sample" && <p className="sample-notice">Sample astrologer profiles · Connect a Supabase project to publish verified experts.</p>}
      <AstrologerDirectory astrologers={catalog.data} />

      <section className="expertise-section" id="expertise">
        <div className="section-heading"><div><span className="eyebrow">A little wisdom for every question</span><h2>Find the guidance you need</h2></div><p>There&apos;s no one-size-fits-all path. Explore the kind of guidance that feels right for you.</p></div>
        <div className="category-grid">{categories.map(({ title, icon: Icon, description }, index) => (
          <Link className="category-card" href={`/astrologers?expertise=${encodeURIComponent(title)}`} key={title}><span className={`category-icon category-${index}`}><Icon size={20} strokeWidth={1.7} /></span><h3>{title}</h3><p>{description}</p><ArrowRight className="category-arrow" size={18} /></Link>
        ))}</div>
      </section>

      <section className="how-section" id="how-it-works">
        <div className="how-intro"><span className="eyebrow">A clear path to clarity</span><h2>Good guidance<br />is just a few steps away.</h2><p>No complicated rituals. Just honest conversations, with someone who understands.</p><Link className="text-link" href="/astrologers">Meet our astrologers <ArrowRight size={16} /></Link><span className="how-sun"><Sun size={108} strokeWidth={0.65} /></span></div>
        <div className="steps">{steps.map(({ number, title, description, icon: Icon }) => (
          <article className="step-card" key={number}><span className="step-number">{number}</span><span className="step-icon"><Icon size={20} /></span><div><h3>{title}</h3><p>{description}</p></div></article>
        ))}</div>
      </section>

      <section className="quote-section"><div className="quote-stars">✦ <span>✧</span> ✦</div><span className="eyebrow">A SPACE TO REFLECT</span><blockquote>“Start with a question. Leave with a little more perspective.”</blockquote><p className="quote-note">Thoughtful conversations, with guidance that meets you where you are.</p></section>

      <section className="faq-section"><div className="section-heading"><div><span className="eyebrow">A few things you might be wondering</span><h2>Good questions, honest answers.</h2></div></div>
        <div className="faq-list">{faqs.map(([question, answer]) => <details className="faq-item" key={question}><summary>{question}<span>+</span></summary><p>{answer}</p></details>)}</div>
      </section>

      <footer className="site-footer"><div className="footer-main">
        <div className="footer-brand"><Link className="brand" href="/"><span className="brand-symbol"><Sparkles size={18} /></span><span>astro<span>vedika</span></span></Link><p>A little more clarity for wherever life takes you.</p></div>
        <div className="footer-column"><b>Explore</b><a href="#astrologers">Our astrologers</a><a href="#expertise">Areas of guidance</a><a href="#how-it-works">How it works</a></div>
        <div className="footer-column"><b>We&apos;re here</b><a href="mailto:hello@astrovedika.in">hello@astrovedika.in</a><Link href="/signup">Join AstroVedika</Link><Link href="/login">Your account</Link></div>
        <div className="footer-note"><Sparkles size={20} /><p>Trust your timing.<br /><em>We&apos;ll be here.</em></p></div>
      </div><div className="footer-bottom"><span>© 2026 AstroVedika. Made with care in India.</span><div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><span>English <ArrowRight size={12} /></span></div></div></footer>
    </main>
  );
}
