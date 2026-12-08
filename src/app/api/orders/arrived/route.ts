import { NextResponse } from "next/server";
import { getDeviceCardForOrder } from "@/lib/card";
import { isSupabaseConfigured, SITE_URL } from "@/lib/env";
import { isSameOrigin, jsonError } from "@/lib/http";
import { notifyOwner, orderLines } from "@/lib/notify";
import { rateLimit } from "@/lib/ratelimit";
import { createServiceClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** العميل يضغط "وصلت" — ينرسل تنبيه لصاحبة المتجر مرة وحدة لكل طلب */
export async function POST(req: Request) {
  if (!isSupabaseConfigured) return jsonError("غير مفعّل", 503);
  if (!isSameOrigin(req)) return jsonError("طلب غير مسموح", 403);
  if (!(await rateLimit("arrived", 10, 600))) return jsonError("محاولات كثيرة، حاول بعد شوي.", 429);

  const body = (await req.json().catch(() => null)) as { orderId?: unknown } | null;
  const orderId = uuidSchema.safeParse(body?.orderId);
  if (!orderId.success) return jsonError("طلب غير صالح");

  const card = await getDeviceCardForOrder(orderId.data);
  if (!card) return jsonError("ما لقينا طلبك على هذا الجهاز", 404);

  const db = createServiceClient();
  const { data: orderNumber, error } = await db.rpc("mark_order_arrived", { p_order: orderId.data, p_card: card.id });
  if (error) return jsonError("صار خطأ، حاول مرة ثانية", 500);
  if (orderNumber === null) return jsonError("بلّغناهم بوصولك مسبقاً 💚 استلم طلبك من الباب", 409);

  const { data: order } = await db.from("orders").select("customer_name,phone,items,notes").eq("id", orderId.data).single();
  if (order) {
    await notifyOwner(
      `🚗 العميل وصل — طلب #${orderNumber}`,
      `${orderLines(order.items, order.notes)}\n${order.customer_name} — ${order.phone}`,
      `${SITE_URL}/admin/orders/${orderId.data}`,
    );
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
