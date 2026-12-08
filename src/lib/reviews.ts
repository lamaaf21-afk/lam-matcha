import "server-only";
import { isSupabaseConfigured } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export type PublicReview = { id: string; name: string; rating: number; comment: string | null; created_at: string };

/** التقييمات المنشورة فقط — والاسم يظهر بس إذا العميل وافق */
export async function getPublishedReviews(limit = 9): Promise<PublicReview[]> {
  if (!isSupabaseConfigured) return [];
  const { data } = await createServiceClient()
    .from("reviews")
    .select("id,customer_name,show_name,rating,comment,created_at")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.show_name ? r.customer_name.split(" ")[0] : "زائر",
    rating: r.rating,
    comment: r.comment,
    created_at: r.created_at,
  }));
}
