import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export type SiteSettings = {
  /** حالة استقبال الطلبات — تتحكم فيها صاحبة المتجر من لوحة التحكم */
  storeOpen: boolean;
  /** الخصم: مخفي ومعطّل لين تفعّله صاحبة المتجر */
  promoActive: boolean;
  /** رسوم بوابة الدفع (للموازنة فقط) */
  feePercent: string;
  feeFixed: string;
  promoPercent: string;
  promoTitle: string;
  promoText: string;
  promoEndsAt: string;
  openLabel: string;
  closedLabel: string;
  announcement: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  heroImage: string;
  slogan: string;
  marquee: string[];
  menuTitle: string;
  storyTitle: string;
  storyText: string;
  loyaltyTitle: string;
  loyaltyText: string;
  instagram: string;
  tiktok: string;
  whatsapp: string;
  colorPrimary: string;
  colorBackground: string;
  colorAccent: string;
  /** صور بطاقة الختم من 0 إلى 6 (اختياري — لو فاضية تُستخدم الصور الافتراضية) */
  stampImages: string[];
  /** وقت التحضير المتوقع اللي يشوفه الزبون بعد الطلب */
  prepTime: string;
  prepNote: string;
  /** طرق الاستلام */
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  /** رسوم التوصيل بالريال */
  deliveryFee: string;
  /** نطاق التوصيل: اسم المنطقة + مركزها "lat,lng" + نصف القطر بالكيلو */
  deliveryAreaName: string;
  deliveryCenter: string;
  deliveryRadiusKm: string;
  /** ثلاث دوائر: قريبة (nearFee) ← وسط (deliveryFee) ← بعيدة لين deliveryRadiusKm (farFee) */
  deliveryNearRadiusKm: string;
  deliveryNearFee: string;
  deliveryMidRadiusKm: string;
  deliveryFarFee: string;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  storeOpen: false,
  promoActive: false,
  feePercent: "2.5",
  feeFixed: "1",
  promoPercent: "15",
  promoTitle: "خصم خاص",
  promoText: "على كل المنيو — لفترة محدودة",
  promoEndsAt: "",
  prepTime: "10-15 دقيقة",
  pickupEnabled: true,
  deliveryEnabled: true,
  deliveryFee: "15",
  deliveryAreaName: "عنيزة",
  deliveryCenter: "26.0844,43.9935",
  deliveryRadiusKm: "12",
  deliveryNearRadiusKm: "4",
  deliveryNearFee: "10",
  deliveryMidRadiusKm: "8",
  deliveryFarFee: "20",
  prepNote: "إذا كان فيه زحمة طلبات ممكن يتأخر شوي، وبنحاول نخلصه لك بأسرع وقت 💚",
  openLabel: "مفتوح الآن",
  closedLabel: "مغلق حالياً",
  announcement: "المشروب السابع علينا 💚 اجمع ٦ أختام واحصل على كوبك المجاني",
  heroEyebrow: "LAM MATCHA",
  heroTitle: "رشفة\nسعادة",
  heroSubtitle: "",
  heroCta: "اطلب الحين",
  heroImage: "",
  slogan: "SIP OF HAPPINESS",
  marquee: ["SIP OF HAPPINESS", "رشفة سعادة", "CEREMONIAL GRADE", "ماتشا طازجة", "MADE WITH LOVE"],
  menuTitle: "المنيو",
  storyTitle: "قصتنا",
  storyText: "",
  loyaltyTitle: "المشروب السابع مجاناً",
  loyaltyText: "مع كل طلب تضيف ختم على بطاقتك. كمّل ٦ أختام والكوب السابع علينا.",
  instagram: "",
  tiktok: "",
  whatsapp: "",
  colorPrimary: "#6f9a2f",
  colorBackground: "#fdebfb",
  colorAccent: "#2f5d3a",
  stampImages: [],
};

const HEX = /^#[0-9a-fA-F]{6}$/;

export function mergeSettings(raw: unknown): SiteSettings {
  const data = (raw && typeof raw === "object" ? raw : {}) as Partial<SiteSettings>;
  const s = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[]) {
    const v = data[key];
    if (v === undefined || v === null) continue;
    if (Array.isArray(DEFAULT_SETTINGS[key])) {
      if (Array.isArray(v)) (s as Record<string, unknown>)[key] = v.filter((x) => typeof x === "string");
    } else if (typeof DEFAULT_SETTINGS[key] === "boolean") {
      if (typeof v === "boolean") (s as Record<string, unknown>)[key] = v;
    } else if (typeof v === "string") {
      (s as Record<string, unknown>)[key] = v;
    }
  }
  for (const k of ["colorPrimary", "colorBackground", "colorAccent"] as const) {
    if (!HEX.test(s[k])) s[k] = DEFAULT_SETTINGS[k];
  }
  return s;
}

export const getSettings = cache(async (): Promise<SiteSettings> => {
  if (!isSupabaseConfigured) return DEFAULT_SETTINGS;
  try {
    const { data } = await createServiceClient().from("site_settings").select("data").eq("id", 1).single();
    return mergeSettings(data?.data);
  } catch {
    return DEFAULT_SETTINGS;
  }
});

/** نسبة الخصم الفعّالة الحين (0 = ما فيه خصم) */
export function activePromoPercent(s: SiteSettings, now = Date.now()): number {
  if (!s.promoActive) return 0;
  const p = Math.floor(Number(s.promoPercent));
  if (!Number.isFinite(p) || p < 1 || p > 90) return 0;
  if (s.promoEndsAt) {
    const end = Date.parse(`${s.promoEndsAt}T23:59:59+03:00`);
    if (Number.isFinite(end) && now > end) return 0;
  }
  return p;
}

export function stampImageFor(settings: SiteSettings, count: number): string {
  const c = Math.max(0, Math.min(6, count));
  return settings.stampImages[c] || `/stamps/stamp-${c}.webp`;
}

export type DeliveryTier = { radiusKm: number; fee: number };
export type DeliveryZone = {
  name: string; lat: number; lng: number;
  /** حد التوصيل الخارجي */
  radiusKm: number;
  /** من الأقرب للأبعد، والرسوم بالهللة. آخر دائرة = radiusKm */
  tiers: DeliveryTier[];
};

function riyalToHalalas(v: string, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 200 ? Math.round(n * 100) : fallback;
}

function km(v: string, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= 100 ? n : fallback;
}

export function deliveryZone(s: SiteSettings): DeliveryZone {
  const [lat, lng] = s.deliveryCenter.split(",").map((x) => Number(x.trim()));
  const ok = Number.isFinite(lat) && Number.isFinite(lng) && lat > 16 && lat < 33 && lng > 34 && lng < 56;
  const outer = km(s.deliveryRadiusKm, 12);
  const mid = Math.min(km(s.deliveryMidRadiusKm, 8), outer);
  const near = Math.min(km(s.deliveryNearRadiusKm, 4), mid);
  const tiers: DeliveryTier[] = [
    { radiusKm: near, fee: riyalToHalalas(s.deliveryNearFee, 1000) },
    { radiusKm: mid, fee: riyalToHalalas(s.deliveryFee, 1500) },
    { radiusKm: outer, fee: riyalToHalalas(s.deliveryFarFee, 2000) },
  ];
  return {
    name: s.deliveryAreaName || "منطقة التوصيل",
    lat: ok ? lat : 26.0844,
    lng: ok ? lng : 43.9935,
    radiusKm: outer,
    tiers,
  };
}
