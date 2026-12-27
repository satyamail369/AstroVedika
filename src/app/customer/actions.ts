"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CustomerProfileState = { error?: string; success?: string };

export async function updateCustomerProfile(_previous: CustomerProfileState, formData: FormData): Promise<CustomerProfileState> {
  const rawDate = formData.get("dateOfBirth");
  const parsed = z.object({
    fullName: z.string().trim().min(1).max(100),
    phone: z.union([z.literal(""), z.string().regex(/^[+0-9 ()-]{7,20}$/)]),
    dateOfBirth: z.union([z.literal(""), z.string().date()]),
    gender: z.enum(["", "female", "male", "non_binary", "prefer_not_to_say"]),
  }).safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    dateOfBirth: rawDate,
    gender: formData.get("gender"),
  });
  if (!parsed.success) return { error: "Please check your profile details." };
  if (parsed.data.dateOfBirth && new Date(`${parsed.data.dateOfBirth}T00:00:00Z`) > new Date()) {
    return { error: "Date of birth cannot be in the future." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to update your profile." };
  const { data: existing } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (existing?.role !== "customer") return { error: "Customer access is required." };
  const { error } = await supabase.from("profiles").update({
    full_name: parsed.data.fullName,
    phone: parsed.data.phone || null,
    date_of_birth: parsed.data.dateOfBirth || null,
    gender: parsed.data.gender || null,
  }).eq("id", user.id);
  if (error) return { error: "We couldn't save your profile." };
  return { success: "Your profile has been saved." };
}
