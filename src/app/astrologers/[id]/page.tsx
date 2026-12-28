import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Languages, MessageCircle, Star } from "lucide-react";
import { getPublicAstrologers } from "@/lib/astrologers-data";
import { avatarUrl } from "@/lib/astrologers";
import { BookingWidget } from "@/components/booking-widget";
import { AstrologerPhoto } from "@/components/astrologer-photo";

export async function generateMetadata({ params }: PageProps<"/astrologers/[id]">) {
  const { id } = await params;
  const catalog = await getPublicAstrologers();
  const astrologer = catalog.data.find((item) => item.id === id);
  return { title: astrologer ? `${astrologer.name} | AstroVedika` : "Astrologer | AstroVedika" };
}

export default async function AstrologerProfilePage({ params }: PageProps<"/astrologers/[id]">) {
  const { id } = await params;
  const catalog = await getPublicAstrologers();
  const astrologer = catalog.data.find((item) => item.id === id);
  if (!astrologer) notFound();

  return (
    <main className="profile-page">
      <header className="catalog-header"><Link href="/">✦ AstroVedika</Link><Link href="/astrologers">Explore astrologers</Link></header>
      <div className="profile-wrap">
        <Link className="text-link profile-back" href="/astrologers"><ArrowLeft size={15} /> All astrologers</Link>
        <section className="profile-hero">
          <AstrologerPhoto
            key={astrologer.imageUrl ?? astrologer.image}
            alt={`${astrologer.name} profile`}
            className="profile-photo-wrap"
            initials={astrologer.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
            sizes="(max-width: 700px) 90vw, 310px"
            src={astrologer.imageUrl ?? (astrologer.image ? avatarUrl(astrologer.image) : undefined)}
          />
          <div className="profile-content"><span className="eyebrow">{astrologer.title}</span><h1>{astrologer.name}</h1>
            <p className="profile-bio">{astrologer.bio}</p>
            <div className="profile-facts"><span><Star size={15} fill="currentColor" /> {astrologer.rating ? astrologer.rating.toFixed(2) : "New"} {astrologer.reviews ? `(${astrologer.reviews.toLocaleString()} reviews)` : "(no reviews yet)"}</span><span>{astrologer.experience} years experience</span><span><Languages size={15} /> {astrologer.languages.join(", ")}</span></div>
            <div className="profile-specialties">{astrologer.specializations.map((item) => <span key={item}>{item}</span>)}</div>
            <div className="profile-booking"><span><strong>₹{astrologer.price}</strong> / minute</span>{catalog.source === "sample" && <Link className="button button-primary" href="/login"><MessageCircle size={16} /> Book a consultation</Link>}</div>
            {catalog.source === "live" && <BookingWidget astrologerId={astrologer.id} />}
            {catalog.source === "sample" && <p className="profile-signin-note">Sample preview only. Secure booking is available for approved live profiles.</p>}
          </div>
        </section>
        {catalog.source === "sample" && <p className="sample-notice">Sample profile for preview. Consultation booking becomes available when the platform is connected to its live database.</p>}
        <section className="profile-details"><span className="eyebrow">A LITTLE ABOUT ME</span><h2>Guidance that meets you where you are.</h2><p>{astrologer.bio}</p><p>Every conversation is private, at your own pace, and focused on what matters to you. Choose an astrologer whose experience and approach feels right for your journey.</p></section>
      </div>
    </main>
  );
}
