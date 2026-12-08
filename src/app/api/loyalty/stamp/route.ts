import { NextResponse } from "next/server";
import { getDeviceCardForOrder } from "@/lib/card";
import { isSupabaseConfigured, SITE_URL } from "@/lib/env";
import { isSameOrigin, jsonError } from "@/lib/http";
import { notifyOwner } from "@/lib/notify";
import { rateLimit } from "@/lib/ratelimit";
import { getSettings, stampImageFor } from "@/lib/settings";
import { createServiceClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSupabaseConfigured) return jsonError("غير مفعّل", 503);
  if (!isSameOrigin(req)) return jsonError("طلب غير مسموح", 403);
  if (!(await rateLimit("stamp", 20, 600))) return jsonError("محاولات كثيرة، حاول بعد شوي.", 429);

  const body = (await req.json().catch(() => null)) as { orderId?: unknown } | null;
  const orderId = uuidSchema.safeParse(body?.orderId);
  if (!orderId.success) return jsonError("طلب غير صالح");

  const card = await getDeviceCardForOrder(orderId.data);
  if (!card) return jsonError("ما لقينا بطاقة الولاء على هذا الجهاز", 404);

  const db = createServiceClient();
  const { data: stamps, error } = await db.rpc("add_loyalty_stamp", { p_order: orderId.data, p_card: card.id });
  if (error) return jsonError("صار خطأ، حاول مرة ثانية", 500);
  if (stamps === -2) return jsonError("بطاقتك مكتملة! استخدم كوبك المجاني أول وبعدها تبدأ بطاقة جديدة.", 409);
  if (stamps === -1) return jsonError("الختم مضاف مسبقاً لهذا الطلب أو الطلب غير مؤكد", 409);

  const { data: order } = await db.from("orders").select("order_number,customer_name,phone").eq("id", orderId.data).single();
  if (order) {
    await notifyOwner(
      stamps === 6 ? "عميل أكمل ٦ أكواب 🎉" : `ختم ولاء جديد (${stamps}/6)`,
      `${order.customer_name} — ${order.phone} — طلب #${order.order_number}${stamps === 6 ? " — يستحق الكوب السابع مجاناً" : ""}`,
      `${SITE_URL}/admin`,
    );
  }

  const settings = await getSettings();
  return NextResponse.json({ stamps, image: stampImageFor(settings, stamps) }, { headers: { "Cache-Control": "no-store" } });
}
