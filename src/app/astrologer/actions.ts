"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AstroActionState = { error?: string; success?: string; isOnline?: boolean };

export async function updateAstrologerProfile(_previous: AstroActionState, formData: FormData): Promise<AstroActionState> {
  const parsed = z.object({
    bio: z.string().trim().min(30).max(5000),
    qualifications: z.string().trim().min(2).max(1200),
    languages: z.string().trim().min(2).max(300),
    experienceYears: z.coerce.number().int().min(0).max(80),
    priceRupees: z.coerce.number().int().min(1).max(100000),
  }).safeParse({
    bio: formData.get("bio"),
    qualifications: formData.get("qualifications"),
    languages: formData.get("languages"),
    experienceYears: formData.get("experienceYears"),
    priceRupees: formData.get("priceRupees"),
  });
  if (!parsed.success) return { error: "Please check your profile details." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to update your profile." };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "astrologer") return { error: "Astrologer access is required." };
  const { error } = await supabase.from("astrologers").update({
    bio: parsed.data.bio,
    qualifications: parsed.data.qualifications.split("\n").map((item) => item.trim()).filter(Boolean),
    languages: parsed.data.languages.split(",").map((item) => item.trim()).filter(Boolean),
    experience_years: parsed.data.experienceYears,
    price_per_minute_paise: parsed.data.priceRupees * 100,
  }).eq("id", user.id);
  if (error) return { error: "We couldn't save your profile. Please try again." };
  return { success: "Your profile has been saved." };
}

export async function addAvailability(_previous: AstroActionState, formData: FormData): Promise<AstroActionState> {
  const parsed = z.object({
    day: z.coerce.number().int().min(0).max(6),
    start: z.string().regex(/^\d{2}:\d{2}$/),
    end: z.string().regex(/^\d{2}:\d{2}$/),
  }).safeParse({ day: formData.get("day"), start: formData.get("start"), end: formData.get("end") });
  if (!parsed.success || parsed.data.start >= parsed.data.end) return { error: "Choose a valid same-day availability window." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to update availability." };
  const { error } = await supabase.from("astrologer_availability").insert({
    astrologer_id: user.id,
    day_of_week: parsed.data.day,
    start_time: parsed.data.start,
    end_time: parsed.data.end,
    timezone: "Asia/Kolkata",
  });
  if (error) return { error: error.code === "23505" ? "That availability window already exists." : "We couldn't save that availability window." };
  return { success: "Availability saved." };
}

export async function toggleAvailability(_previous: AstroActionState, formData: FormData): Promise<AstroActionState> {
  const isOnline = formData.get("isOnline") === "true";
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to update your status." };
  const { error } = await supabase.from("astrologers").update({ is_online: isOnline }).eq("id", user.id);
  if (error) return { error: "We couldn't update your online status." };
  return { success: isOnline ? "You are now shown as online." : "You are now shown as offline.", isOnline };
}

export async function removeAvailability(_previous: AstroActionState, formData: FormData): Promise<AstroActionState> {
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid availability window." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to update availability." };
  const { error } = await supabase.from("astrologer_availability").delete().eq("id", id.data).eq("astrologer_id", user.id);
  return error ? { error: "We couldn't remove that availability window." } : { success: "Availability removed." };
}
