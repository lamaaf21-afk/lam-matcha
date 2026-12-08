import { NextResponse } from "next/server";
import { getDeviceCards } from "@/lib/card";
import { isSupabaseConfigured } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ACTIVE = ["paid", "free_confirmed", "preparing", "out_for_delivery", "completed"];

/** آخر طلب شغّال لهذا الجهاز (عن طريق كوكي البطاقة)، عشان العميل يرجع له من أي صفحة */
export async function GET() {
  const none = NextResponse.json({ order: null }, { headers: { "Cache-Control": "no-store" } });
  if (!isSupabaseConfigured) return none;
  const cards = await getDeviceCards();
  if (cards.length === 0) return none;
  const since = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
  const { data } = await createServiceClient()
    .from("orders")
    .select("id,order_number,status,fulfillment,created_at")
    .in("card_id", cards.map((c) => c.id))
    .in("status", ACTIVE)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  // المكتمل يختفي بعد ساعتين
  if (!data || (data.status === "completed" && Date.now() - Date.parse(data.created_at) > 2 * 60 * 60 * 1000)) return none;
  return NextResponse.json(
    { order: { id: data.id, number: data.order_number, status: data.status, delivery: data.fulfillment === "delivery" } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
