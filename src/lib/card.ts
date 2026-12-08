import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";

/** بطاقة الولاء مربوطة بكوكي سري httpOnly — المتصفح ما يقدر يقراه بالجافاسكربت،
 *  وقاعدة البيانات تحفظ بصمته (hash) فقط وليس القيمة نفسها. */
const COOKIE = "lm_card";

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export type LoyaltyCard = { id: string; stamps: number; free_cups_redeemed: number; lifetime_stamps: number };

export async function getCurrentCard(): Promise<LoyaltyCard | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length < 40) return null;
  const { data } = await createServiceClient()
    .from("loyalty_cards")
    .select("id,stamps,free_cups_redeemed,lifetime_stamps")
    .eq("token_hash", hash(token))
    .maybeSingle();
  return (data as LoyaltyCard) ?? null;
}

/** يرجّع البطاقة الحالية أو ينشئ وحدة جديدة (يُستدعى من Route Handler فقط) */
export async function getOrCreateCard(name: string, phone: string): Promise<LoyaltyCard> {
  const existing = await getCurrentCard();
  const db = createServiceClient();
  if (existing) {
    await db.from("loyalty_cards").update({ customer_name: name, phone, updated_at: new Date().toISOString() }).eq("id", existing.id);
    return existing;
  }
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await db
    .from("loyalty_cards")
    .insert({ token_hash: hash(token), customer_name: name, phone })
    .select("id,stamps,free_cups_redeemed,lifetime_stamps")
    .single();
  if (error || !data) throw new Error("card create failed");
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365 * 2,
  });
  return data as LoyaltyCard;
}
