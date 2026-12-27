import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { astrologers as sampleAstrologers, type Astrologer } from "@/lib/astrologers";

type CatalogResult = { data: Astrologer[]; source: "sample" | "live"; error?: string };
type LiveAstrologerRecord = {
  id: string;
  bio: string;
  experience_years: number;
  languages: string[];
  price_per_minute_paise: number;
  is_online: boolean;
  avatar_path: string | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
  astrologer_specializations: { specializations: { name: string } | { name: string }[] | null }[];
  reviews: { rating: number; is_published: boolean }[];
};

export async function getPublicAstrologers(): Promise<CatalogResult> {
  const admin = createSupabaseAdminClient();
  if (!admin) return { data: sampleAstrologers, source: "sample" };

  const { data, error } = await admin.from("astrologers").select(`
    id,bio,experience_years,languages,price_per_minute_paise,is_online,avatar_path,
    profiles!astrologers_id_fkey(full_name),
    astrologer_specializations(specializations(name)),
    reviews(rating,is_published)
  `).eq("approval_status", "approved");
  if (error) {
    console.error("Could not load approved astrologers", error);
    return { data: [], source: "live", error: "We couldn't load astrologers right now. Please try again." };
  }

  const rows = (data ?? []) as unknown as LiveAstrologerRecord[];
  const profiles = await Promise.all(rows.map(async (row) => {
    let imageUrl: string | undefined;
    if (row.avatar_path) {
      const { data: signed, error: imageError } = await admin.storage
        .from("astrologer-photos").createSignedUrl(row.avatar_path, 60 * 60);
      if (imageError) console.error("Could not sign astrologer photo URL", imageError);
      imageUrl = signed?.signedUrl;
    }
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const reviews = (row.reviews ?? []).filter((review) => review.is_published);
    const specializations = row.astrologer_specializations
      .map((item) => Array.isArray(item.specializations) ? item.specializations[0]?.name : item.specializations?.name)
      .filter((name): name is string => Boolean(name));
    const rating = reviews.length
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : 0;
    return {
      id: row.id,
      name: profile?.full_name ?? "AstroVedika astrologer",
      title: specializations[0] ?? "Astrologer",
      experience: row.experience_years,
      specializations,
      languages: row.languages,
      rating,
      reviews: reviews.length,
      price: row.price_per_minute_paise / 100,
      online: row.is_online,
      image: "",
      imageUrl,
      bio: row.bio,
    };
  }));
  return { data: profiles, source: "live" };
}
