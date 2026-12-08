"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { rateLimit } from "@/lib/ratelimit";
import { DEFAULT_SETTINGS, mergeSettings, type SiteSettings } from "@/lib/settings";
import { createSessionClient } from "@/lib/supabase/server";
import { optionGroupsSchema } from "@/lib/options";
import { sendTelegramTest } from "@/lib/notify";

export type ActionState = { error?: string; ok?: string } | undefined;

// ---------------- الدخول ----------------
export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return { error: "اربط Supabase أولاً." };
  if (!(await rateLimit("admin-login", 5, 900))) return { error: "محاولات كثيرة. انتظر ١٥ دقيقة." };
  const email = z.string().email().safeParse(fd.get("email"));
  const password = z.string().min(8).max(200).safeParse(fd.get("password"));
  if (!email.success || !password.success) return { error: "البريد أو كلمة المرور غير صحيحة." };
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password: password.data });
  if (error) return { error: "البريد أو كلمة المرور غير صحيحة." };
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) {
    await supabase.auth.signOut();
    return { error: "هذا الحساب ما عنده صلاحية مشرف." };
  }
  redirect("/admin");
}

export async function logoutAction() {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ---------------- رفع الصور ----------------
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function uploadImage(supabase: Awaited<ReturnType<typeof createSessionClient>>, file: File, folder: string) {
  if (!IMAGE_TYPES[file.type]) throw new Error("الصورة لازم تكون JPG أو PNG أو WEBP");
  if (file.size > 5 * 1024 * 1024) throw new Error("حجم الصورة أكبر من ٥ ميجا");
  const path = `${folder}/${randomUUID()}.${IMAGE_TYPES[file.type]}`;
  const { error } = await supabase.storage.from("media").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("فشل رفع الصورة");
  return supabase.storage.from("media").getPublicUrl(path).data.publicUrl;
}

function fileFrom(fd: FormData, key: string): File | null {
  const f = fd.get(key);
  return f instanceof File && f.size > 0 ? f : null;
}

// ---------------- المنتجات ----------------
const productSchema = z.object({
  name: z.string().trim().min(1, "اسم المنتج مطلوب").max(80),
  name_en: z.string().trim().max(80).optional().transform((v) => v || null),
  description: z.string().trim().max(500).optional().transform((v) => v || null),
  price: z.coerce.number().min(0, "السعر غير صحيح").max(100000),
  badge: z.string().trim().max(30).optional().transform((v) => v || null),
  allergens: z.string().trim().max(120).optional().transform((v) => v || null),
  sort: z.coerce.number().int().min(-1000).max(1000).default(0),
});

export async function saveProductAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const parsed = productSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  let options: unknown = [];
  try {
    options = JSON.parse(String(fd.get("options") || "[]"));
  } catch {
    return { error: "الخيارات غير صالحة" };
  }
  const groups = optionGroupsSchema.safeParse(options);
  if (!groups.success) return { error: "تأكد إن كل مجموعة خيارات لها اسم وخيار واحد على الأقل" };
  const id = fd.get("id");
  const row: Record<string, unknown> = {
    allergens: parsed.data.allergens,
    options: groups.data,
    name: parsed.data.name,
    name_en: parsed.data.name_en,
    description: parsed.data.description,
    price_halalas: Math.round(parsed.data.price * 100),
    badge: parsed.data.badge,
    sort: parsed.data.sort,
    is_drink: fd.get("is_drink") === "on",
    active: fd.get("active") === "on",
    updated_at: new Date().toISOString(),
  };
  try {
    const img = fileFrom(fd, "image");
    if (img) row.image_url = await uploadImage(supabase, img, "products");
    if (fd.get("remove_image") === "on") row.image_url = null;
  } catch (e) {
    return { error: (e as Error).message };
  }

  const q = typeof id === "string" && z.string().uuid().safeParse(id).success
    ? supabase.from("products").update(row).eq("id", id)
    : supabase.from("products").insert(row);
  const { error } = await q;
  if (error) return { error: "ما قدرنا نحفظ المنتج" };
  revalidatePath("/", "layout");
  redirect("/admin/products?saved=1");
}

export async function deleteProductAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  await supabase.from("products").delete().eq("id", id.data);
  revalidatePath("/", "layout");
  redirect("/admin/products");
}

// ---------------- إعدادات الواجهة ----------------
export async function saveSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const { data: current } = await supabase.from("site_settings").select("data").eq("id", 1).single();
  const prev = mergeSettings(current?.data);
  const next: SiteSettings = { ...prev };

  const textKeys = [
    "announcement", "heroEyebrow", "heroTitle", "heroSubtitle", "heroCta", "slogan", "menuTitle",
    "storyTitle", "storyText", "loyaltyTitle", "loyaltyText", "instagram", "tiktok", "whatsapp",
    "colorPrimary", "colorBackground", "colorAccent", "openLabel", "closedLabel",
    "promoPercent", "promoTitle", "promoText", "promoEndsAt", "prepTime", "prepNote",
  ] as const;
  for (const k of textKeys) {
    const v = fd.get(k);
    if (typeof v === "string") next[k] = v.trim().slice(0, 600);
  }
  for (const k of ["instagram", "tiktok", "whatsapp"] as const) {
    if (next[k] && !/^https:\/\/[^\s]+$/.test(next[k])) return { error: "الروابط لازم تبدأ بـ https://" };
  }
  next.promoActive = fd.get("promoActive") === "on";
  if (next.promoEndsAt && !/^\d{4}-\d{2}-\d{2}$/.test(next.promoEndsAt)) return { error: "تاريخ نهاية الخصم غير صحيح" };
  const pct = Number(next.promoPercent);
  if (next.promoActive && !(Number.isInteger(pct) && pct >= 1 && pct <= 90)) return { error: "نسبة الخصم لازم تكون رقم من 1 إلى 90" };
  if (fd.get("fulfillmentSection") === "1") {
    next.pickupEnabled = fd.get("pickupEnabled") === "on";
    next.deliveryEnabled = fd.get("deliveryEnabled") === "on";
    if (!next.pickupEnabled && !next.deliveryEnabled) return { error: "لازم تخلين طريقة وحدة على الأقل: استلام أو توصيل" };
    for (const k of ["deliveryNearFee", "deliveryFee", "deliveryFarFee"] as const) {
      const fee = Number(fd.get(k));
      if (!(fd.get(k) !== "" && Number.isFinite(fee) && fee >= 0 && fee <= 200)) return { error: "رسوم التوصيل لازم تكون رقم من 0 إلى 200" };
      next[k] = String(fee);
    }
    const area = String(fd.get("deliveryAreaName") ?? "").trim().slice(0, 40);
    if (area) next.deliveryAreaName = area;
    const center = String(fd.get("deliveryCenter") ?? "").replace(/\s/g, "");
    const m = center.match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
    if (!m || +m[1] < 16 || +m[1] > 33 || +m[2] < 34 || +m[2] > 56) return { error: "مركز النطاق لازم يكون بالشكل: 26.0844,43.9935" };
    next.deliveryCenter = `${m[1]},${m[2]}`;
    const near = Number(fd.get("deliveryNearRadiusKm"));
    const mid = Number(fd.get("deliveryMidRadiusKm"));
    const radius = Number(fd.get("deliveryRadiusKm"));
    if (!(radius >= 1 && radius <= 40)) return { error: "حجم النطاق لازم يكون من 1 إلى 40 كم" };
    if (!(near >= 0.5 && near <= mid && mid <= radius)) return { error: "الدوائر لازم تكبر من القريبة للبعيدة" };
    next.deliveryNearRadiusKm = String(near);
    next.deliveryMidRadiusKm = String(mid);
    next.deliveryRadiusKm = String(radius);
    const mapUrl = String(fd.get("pickupMapUrl") ?? "").trim().slice(0, 500);
    const note = String(fd.get("pickupNote") ?? "").trim().slice(0, 300);
    if (mapUrl && !/^https:\/\/[^\s]+$/.test(mapUrl)) return { error: "رابط الموقع لازم يبدأ بـ https://" };
    const { error: privErr } = await supabase
      .from("private_settings")
      .update({ pickup_map_url: mapUrl || null, pickup_note: note || null, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (privErr) return { error: "ما قدرنا نحفظ موقع البيت. تأكدي إنك شغلتِ ملف SQL التوصيل (004)." };
  }
  const marquee = fd.get("marquee");
  if (typeof marquee === "string") next.marquee = marquee.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 12);

  try {
    const hero = fileFrom(fd, "heroImageFile");
    if (hero) next.heroImage = await uploadImage(supabase, hero, "site");
    if (fd.get("removeHeroImage") === "on") next.heroImage = "";

    const stamps = [...prev.stampImages];
    for (let i = 0; i <= 6; i++) {
      const f = fileFrom(fd, `stamp${i}`);
      if (f) stamps[i] = await uploadImage(supabase, f, "stamps");
    }
    if (fd.get("resetStamps") === "on") stamps.length = 0;
    next.stampImages = Array.from({ length: stamps.length }, (_, i) => stamps[i] ?? "");
  } catch (e) {
    return { error: (e as Error).message };
  }

  const { error } = await supabase
    .from("site_settings")
    .update({ data: mergeSettings(next), updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) return { error: "ما قدرنا نحفظ الإعدادات" };
  revalidatePath("/", "layout");
  return { ok: "تم الحفظ ✓ التعديلات ظهرت في الموقع." };
}

export async function resetSettingsAction() {
  const { supabase } = await requireAdmin();
  await supabase.from("site_settings").update({ data: DEFAULT_SETTINGS }).eq("id", 1);
  revalidatePath("/", "layout");
  redirect("/admin/settings");
}

// ---------------- فتح/إغلاق المتجر ----------------
export async function toggleStoreAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const { data: current } = await supabase.from("site_settings").select("data").eq("id", 1).single();
  const next = { ...mergeSettings(current?.data), storeOpen: fd.get("open") === "1" };
  await supabase.from("site_settings").update({ data: next, updated_at: new Date().toISOString() }).eq("id", 1);
  revalidatePath("/", "layout");
}

// ---------------- تجربة الإشعارات ----------------
export async function testNotifyAction(_: ActionState, _fd: FormData): Promise<ActionState> {
  await requireAdmin();
  if (!(await rateLimit("notify-test", 5, 300))) return { error: "جربتِ كثير، انتظري ٥ دقايق." };
  const r = await sendTelegramTest();
  return r.ok ? { ok: "انرسلت! شيكي قروب تيليجرام." } : { error: r.error };
}

// ---------------- رسوم البوابة (للموازنة) ----------------
export async function saveFeesAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const pct = Number(fd.get("feePercent"));
  const fixed = Number(fd.get("feeFixed"));
  if (!(pct >= 0 && pct <= 20) || !(fixed >= 0 && fixed <= 20)) return;
  const { data: current } = await supabase.from("site_settings").select("data").eq("id", 1).single();
  const next = { ...mergeSettings(current?.data), feePercent: String(pct), feeFixed: String(fixed) };
  await supabase.from("site_settings").update({ data: next, updated_at: new Date().toISOString() }).eq("id", 1);
  revalidatePath("/admin/finance");
}

// ---------------- الطلبات والتنبيهات ----------------
const STATUSES = ["paid", "preparing", "out_for_delivery", "completed", "cancelled", "free_confirmed"] as const;

export async function updateOrderStatusAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = z.string().uuid().safeParse(fd.get("id"));
  const status = z.enum(STATUSES).safeParse(fd.get("status"));
  if (!id.success || !status.success) return;
  await supabase.from("orders").update({ status: status.data }).eq("id", id.data).neq("status", "pending_payment");
  revalidatePath("/admin", "layout");
}

export async function markNotificationsReadAction() {
  const { supabase } = await requireAdmin();
  await supabase.from("notifications").update({ read: true }).eq("read", false);
  revalidatePath("/admin");
}

// ---------------- التقييمات ----------------
export async function moderateReviewAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = z.string().uuid().safeParse(fd.get("id"));
  const op = z.enum(["publish", "hide", "show_name", "hide_name", "delete"]).safeParse(fd.get("op"));
  if (!id.success || !op.success) return;
  const q = supabase.from("reviews");
  if (op.data === "delete") await q.delete().eq("id", id.data);
  else if (op.data === "publish") await q.update({ status: "published" }).eq("id", id.data);
  else if (op.data === "hide") await q.update({ status: "hidden" }).eq("id", id.data);
  else await q.update({ show_name: op.data === "show_name" }).eq("id", id.data);
  revalidatePath("/", "layout");
}
