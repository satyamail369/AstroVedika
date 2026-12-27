import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AstrologerDirectory } from "@/components/astrologer-directory";
import { getPublicAstrologers } from "@/lib/astrologers-data";
import { connection } from "next/server";

export const metadata = { title: "Meet our astrologers | AstroVedika" };

export default async function AstrologersPage() {
  await connection();
  const catalog = await getPublicAstrologers();
  return (
    <main className="catalog-page">
      <header className="catalog-header"><Link href="/">← AstroVedika</Link><span>Find thoughtful guidance</span></header>
      <div className="catalog-intro"><Link className="text-link" href="/"><ArrowLeft size={15} /> Home</Link><span className="eyebrow">YOUR NEXT STEP STARTS WITH A CONVERSATION</span><h1>Meet your astrologer.</h1><p>Browse experienced, independent experts and find the kind of guidance that feels right for you.</p></div>
      {catalog.error && <p className="catalog-error" role="alert">{catalog.error}</p>}
      {catalog.source === "sample" && <p className="sample-notice">Sample astrologer profiles · Live profiles appear here after Supabase setup and administrator approval.</p>}
      <AstrologerDirectory astrologers={catalog.data} />
    </main>
  );
}
