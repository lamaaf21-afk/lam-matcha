import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export type SiteSettings = {
  /** حالة استقبال الطلبات — تتحكم فيها صاحبة المتجر من لوحة التحكم */
  storeOpen: boolean;
  /** وضع الصيانة: الموقع مقفول للزبائن وصاحبة المتجر بس تشوفه */
  maintenanceMode: boolean;
  maintenanceText: string;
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
  /** دوائر التوصيل، كل وحدة "lat,lng,radiusKm,feeRiyal". فاضية = نستخدم الدوائر القديمة حول الوسط */
  deliveryCircles: string[];
};

export const DEFAULT_SETTINGS: SiteSettings = {
  storeOpen: false,
  maintenanceMode: false,
  maintenanceText: "المتجر تحت الصيانة، راجعين لكم قريب 💚",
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
  deliveryCircles: [],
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

export type DeliveryCircle = { lat: number; lng: number; radiusKm: number; /** بالهللة */ fee: number };
export type DeliveryZone = {
  name: string;
  /** مكان بداية الخريطة */
  lat: number;
  lng: number;
  circles: DeliveryCircle[];
};

function riyalToHalalas(v: string, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 200 ? Math.round(n * 100) : fallback;
}

function km(v: string, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= 100 ? n : fallback;
}

const inSaudi = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && lat > 16 && lat < 33 && lng > 34 && lng < 56;

/** "lat,lng,radiusKm,feeRiyal" → دائرة، أو null لو غلط */
export function parseCircle(v: string): DeliveryCircle | null {
  const [lat, lng, r, fee] = v.split(",").map((x) => Number(x.trim()));
  if (!inSaudi(lat, lng)) return null;
  if (!(Number.isFinite(r) && r >= 0.3 && r <= 40)) return null;
  if (!(Number.isFinite(fee) && fee >= 0 && fee <= 200)) return null;
  return { lat, lng, radiusKm: r, fee: Math.round(fee * 100) };
}

export function deliveryZone(s: SiteSettings): DeliveryZone {
  const [lat0, lng0] = s.deliveryCenter.split(",").map((x) => Number(x.trim()));
  const ok = inSaudi(lat0, lng0);
  const lat = ok ? lat0 : 26.0844;
  const lng = ok ? lng0 : 43.9935;
  let circles = s.deliveryCircles.map(parseCircle).filter((c): c is DeliveryCircle => c !== null);
  if (circles.length === 0) {
    // الإعداد القديم: ثلاث دوائر حول نفس الوسط
    const outer = km(s.deliveryRadiusKm, 12);
    const mid = Math.min(km(s.deliveryMidRadiusKm, 8), outer);
    const near = Math.min(km(s.deliveryNearRadiusKm, 4), mid);
    circles = [
      { lat, lng, radiusKm: near, fee: riyalToHalalas(s.deliveryNearFee, 1000) },
      { lat, lng, radiusKm: mid, fee: riyalToHalalas(s.deliveryFee, 1500) },
      { lat, lng, radiusKm: outer, fee: riyalToHalalas(s.deliveryFarFee, 2000) },
    ];
  }
  const biggest = circles.reduce((a, b) => (b.radiusKm > a.radiusKm ? b : a), circles[0]);
  return { name: s.deliveryAreaName || "منطقة التوصيل", lat: biggest.lat, lng: biggest.lng, circles };
}
