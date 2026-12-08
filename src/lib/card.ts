import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";

/** بطاقة الولاء مربوطة بكوكي سري httpOnly — المتصفح ما يقدر يقراه بالجافاسكربت،
 *  وقاعدة البيانات تحفظ بصمته (hash) فقط وليس القيمة نفسها.
 *
 *  كل رقم جوال له بطاقته الخاصة حتى لو طلبوا من نفس الجهاز:
 *  - lm_card  = البطاقة الحالية (آخر رقم طلب من هالجهاز)
 *  - lm_cards = كل بطاقات هالجهاز (أقصى شي 6)، عشان لو رجع رقم قديم يرجع لبطاقته */
const COOKIE = "lm_card";
const ALL = "lm_cards";
const MAX_CARDS = 6;
const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 365 * 2,
};

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export type LoyaltyCard = { id: string; stamps: number; free_cups_redeemed: number; lifetime_stamps: number };
type DeviceCard = LoyaltyCard & { phone: string | null; token: string };

const valid = (t: unknown): t is string => typeof t === "string" && t.length >= 40 && t.length <= 64 && /^[\w-]+$/.test(t);

async function deviceTokens(): Promise<{ current: string | null; all: string[] }> {
  const jar = await cookies();
  const current = jar.get(COOKIE)?.value;
  let all: string[] = [];
  try {
    const raw = JSON.parse(jar.get(ALL)?.value ?? "[]");
    if (Array.isArray(raw)) all = raw.filter(valid).slice(0, MAX_CARDS);
  } catch {}
  const cur = valid(current) ? current : null;
  if (cur && !all.includes(cur)) all = [cur, ...all].slice(0, MAX_CARDS);
  return { current: cur, all };
}

/** كل بطاقات هالجهاز */
export async function getDeviceCards(): Promise<DeviceCard[]> {
  const { all } = await deviceTokens();
  if (all.length === 0) return [];
  const byHash = new Map(all.map((t) => [hash(t), t]));
  const { data } = await createServiceClient()
    .from("loyalty_cards")
    .select("id,stamps,free_cups_redeemed,lifetime_stamps,phone,token_hash")
    .in("token_hash", [...byHash.keys()]);
  return (data ?? []).map(({ token_hash, ...c }) => ({ ...(c as LoyaltyCard & { phone: string | null }), token: byHash.get(token_hash as string)! }));
}

export async function getCurrentCard(): Promise<LoyaltyCard | null> {
  const { current } = await deviceTokens();
  if (!current) return null;
  const { data } = await createServiceClient()
    .from("loyalty_cards")
    .select("id,stamps,free_cups_redeemed,lifetime_stamps")
    .eq("token_hash", hash(current))
    .maybeSingle();
  return (data as LoyaltyCard) ?? null;
}

/** بطاقة هالرقم على هالجهاز (بدون إنشاء) */
export async function findDeviceCardForPhone(phone: string): Promise<LoyaltyCard | null> {
  return (await getDeviceCards()).find((c) => c.phone === phone) ?? null;
}

/** بطاقة الطلب إذا الطلب انطلب من هالجهاز (أي رقم من أرقامه) */
export async function getDeviceCardForOrder(orderId: string): Promise<LoyaltyCard | null> {
  const cards = await getDeviceCards();
  if (cards.length === 0) return null;
  const { data } = await createServiceClient()
    .from("orders")
    .select("card_id")
    .eq("id", orderId)
    .in("card_id", cards.map((c) => c.id))
    .maybeSingle();
  return cards.find((c) => c.id === data?.card_id) ?? null;
}

async function remember(token: string, all: string[]) {
  const jar = await cookies();
  jar.set(COOKIE, token, COOKIE_OPTS);
  jar.set(ALL, JSON.stringify([token, ...all.filter((t) => t !== token)].slice(0, MAX_CARDS)), COOKIE_OPTS);
}

/** يرجّع بطاقة هالرقم على هالجهاز أو ينشئ وحدة جديدة له (يُستدعى من Route Handler فقط) */
export async function getOrCreateCard(name: string, phone: string): Promise<LoyaltyCard> {
  const db = createServiceClient();
  const { all } = await deviceTokens();
  const cards = await getDeviceCards();
  // بطاقة نفس الرقم على هالجهاز، أو بطاقة قديمة ما لها رقم
  const mine = cards.find((c) => c.phone === phone) ?? cards.find((c) => !c.phone);
  if (mine) {
    await db.from("loyalty_cards").update({ customer_name: name, phone, updated_at: new Date().toISOString() }).eq("id", mine.id);
    await remember(mine.token, all);
    const { token: _t, phone: _p, ...card } = mine;
    return card;
  }
  // رقم جديد على هالجهاز = بطاقة جديدة من الصفر (ما ياخذ أختام رقم ثاني)
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await db
    .from("loyalty_cards")
    .insert({ token_hash: hash(token), customer_name: name, phone })
    .select("id,stamps,free_cups_redeemed,lifetime_stamps")
    .single();
  if (error || !data) throw new Error("card create failed");
  await remember(token, all);
  return data as LoyaltyCard;
}
