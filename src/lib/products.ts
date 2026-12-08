import "server-only";
import { parseGroups, type OptionGroup } from "@/lib/options";
import { isSupabaseConfigured } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export type Product = {
  id: string;
  name: string;
  name_en: string | null;
  description: string | null;
  price_halalas: number;
  image_url: string | null;
  badge: string | null;
  allergens: string | null;
  options: OptionGroup[];
  is_drink: boolean;
  active: boolean;
  sort: number;
};

const MILK: OptionGroup[] = [
  { name: "نوع الحليب", required: true, choices: [{ label: "فانيليا", price_halalas: 0 }, { label: "جوز الهند", price_halalas: 0 }] },
];

export const DEMO_PRODUCTS: Product[] = [
  { id: "00000000-0000-4000-8000-000000000001", name: "كلاسيك ماتشا", name_en: "Classic Matcha", description: "حليب: فانيليا أو جوز هند", price_halalas: 2200, image_url: null, badge: null, allergens: "صويا", options: MILK, is_drink: true, active: true, sort: 1 },
  { id: "00000000-0000-4000-8000-000000000002", name: "سيجنتشر لام", name_en: "Signature Lam", description: "ماتشا اللوتس", price_halalas: 2200, image_url: null, badge: "الأفضل مبيعاً", allergens: "صويا", options: [], is_drink: true, active: true, sort: 2 },
  { id: "00000000-0000-4000-8000-000000000003", name: "ماتشا قرفة", name_en: "Cinnamon Matcha", description: null, price_halalas: 2200, image_url: null, badge: null, allergens: "صويا، قرفة", options: [], is_drink: true, active: true, sort: 3 },
];

export async function getActiveProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured) return DEMO_PRODUCTS;
  const { data, error } = await createServiceClient()
    .from("products")
    .select("id,name,name_en,description,price_halalas,image_url,badge,allergens,options,is_drink,active,sort")
    .eq("active", true)
    .order("sort", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) {
    console.error("products load failed", error.message);
    return [];
  }
  return (data ?? []).map((p) => ({ ...p, options: parseGroups(p.options) })) as Product[];
}
