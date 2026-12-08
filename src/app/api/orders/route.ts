import { NextResponse } from "next/server";
import { findDeviceCardForPhone, getOrCreateCard } from "@/lib/card";
import { isPaymentConfigured, isSupabaseConfigured } from "@/lib/env";
import { isSameOrigin, jsonError } from "@/lib/http";
import { deliveryLines, notifyOwner, orderLines } from "@/lib/notify";
import type { OrderItem } from "@/lib/orders";
import { rateLimit } from "@/lib/ratelimit";
import { createServiceClient } from "@/lib/supabase/server";
import { orderRequestSchema } from "@/lib/validation";
import { parseGroups, resolveSelection, selectionKey } from "@/lib/options";
import { SITE_URL } from "@/lib/env";
import { isAdminSession } from "@/lib/admin";
import { notifyPaidOrder } from "@/lib/orders";
import { activePromoPercent, deliveryZone, getSettings } from "@/lib/settings";
import { deliveryFeeFor, insideZone } from "@/lib/geo";
import { applyPromo } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSupabaseConfigured) return jsonError("المتجر في وضع العرض حالياً، الطلبات غير مفعّلة بعد.", 503);
  if (!isSameOrigin(req)) return jsonError("طلب غير مسموح", 403);
  if (!(await rateLimit("orders", 10, 600))) return jsonError("محاولات كثيرة، حاول بعد شوي.", 429);

  const settings = await getSettings();
  const promo = activePromoPercent(settings);
  // 🧪 وضع التجربة: لين ما يتفعل ميسر، المشرفة (وهي داخلة لوحة التحكم) تقدر تأكد طلب بدون دفع.
  // يقفل لحاله أول ما تنحط مفاتيح ميسر.
  const testMode = !isPaymentConfigured && (await isAdminSession());
  if (!settings.storeOpen && !testMode) return jsonError("المتجر مغلق حالياً، ما نستقبل طلبات الحين.", 423);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("بيانات غير صالحة");
  }
  const parsed = orderRequestSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "بيانات غير صالحة");
  const { name, phone, notes, items, freeCupKey, fulfillment, address } = parsed.data;
  if (fulfillment === "pickup" && !settings.pickupEnabled) return jsonError("الاستلام غير متاح حالياً، اختر توصيل.");
  if (fulfillment === "delivery" && !settings.deliveryEnabled) return jsonError("التوصيل غير متاح حالياً، اختر استلام.");
  if (fulfillment === "delivery" && !address) return jsonError("اكتب عنوان التوصيل");
  const zone = deliveryZone(settings);
  if (fulfillment === "delivery" && address) {
    if (typeof address.lat !== "number" || typeof address.lng !== "number") return jsonError("حدد مكان الدبوس على الخريطة");
    if (!insideZone(address, zone)) return jsonError(`التوصيل داخل ${zone.name} بس. تقدر تختار استلام من المنزل.`);
  }
  const deliveryFee = fulfillment === "delivery" && address ? deliveryFeeFor(address, zone) : 0;
  const cleanAddress = fulfillment === "delivery" && address
    ? Object.fromEntries(Object.entries(address).filter(([, v]) => v !== "" && v !== undefined))
    : null;

  // الأسعار والخيارات تُحسب من قاعدة البيانات فقط — ما نثق بأي سعر يجي من المتصفح
  const db = createServiceClient();
  const ids = [...new Set(items.map((i) => i.id))];
  const { data: products, error } = await db
    .from("products")
    .select("id,name,price_halalas,is_drink,options")
    .in("id", ids)
    .eq("active", true);
  if (error) return jsonError("صار خطأ، حاول مرة ثانية", 500);
  if (!products || products.length !== ids.length) return jsonError("بعض المنتجات غير متوفرة، حدّث السلة.");
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines = new Map<string, OrderItem & { is_drink: boolean }>();
  for (const it of items) {
    const p = byId.get(it.id)!;
    const r = resolveSelection(parseGroups(p.options), it.options);
    if (!r.ok) return jsonError(`${p.name}: ${r.error}`);
    const key = selectionKey(p.id, it.options);
    const prev = lines.get(key);
    if (prev) prev.qty = Math.min(20, prev.qty + it.qty);
    else lines.set(key, { product_id: p.id, name: p.name, unit_halalas: applyPromo(p.price_halalas + r.extra, promo), qty: it.qty, options: r.picked, is_drink: p.is_drink });
  }
  const orderItems: OrderItem[] = [...lines.values()].map(({ is_drink: _d, ...rest }) => rest);
  const subtotal = orderItems.reduce((s, i) => s + i.unit_halalas * i.qty, 0);

  let discount = 0;
  let isFreeCup = false;
  if (freeCupKey) {
    const card = await findDeviceCardForPhone(phone);
    if (!card || card.stamps < 6) return jsonError("بطاقتك ما فيها ٦ أختام بعد.");
    const line = lines.get(freeCupKey);
    if (!line || !line.is_drink) return jsonError("الكوب المجاني لازم يكون مشروب من السلة.");
    discount = line.unit_halalas;
    isFreeCup = true;
  }
  const total = subtotal - discount + deliveryFee;
  if (total > 0 && !isPaymentConfigured && !testMode) return jsonError("الدفع غير مفعّل بعد.", 503);
  if (total > 0 && total < 100) return jsonError("أقل مبلغ للدفع ١ ريال.");

  const card = await getOrCreateCard(name, phone);

  const { data: order, error: insErr } = await db
    .from("orders")
    .insert({
      card_id: card.id,
      customer_name: name,
      phone,
      notes: notes || null,
      items: orderItems,
      subtotal_halalas: subtotal,
      discount_halalas: discount,
      fulfillment,
      delivery_fee_halalas: deliveryFee,
      address: cleanAddress,
      total_halalas: total,
      is_free_cup: isFreeCup,
      promo_percent: promo,
    })
    .select("id,order_number,total_halalas")
    .single();
  if (insErr || !order) return jsonError("ما قدرنا ننشئ الطلب، حاول مرة ثانية", 500);

  if (total === 0) {
    const { data: ok } = await db.rpc("confirm_free_order", { p_order: order.id });
    if (ok !== true) return jsonError("ما قدرنا نأكد الكوب المجاني.", 409);
    await notifyOwner(`${fulfillment === "delivery" ? "🛵 توصيل" : "🏠 استلام"} — طلب كوب مجاني #${order.order_number}`, `${orderLines(orderItems, notes)}\n${name} — ${phone} يطلب كوبه المجاني${deliveryLines(fulfillment, cleanAddress)}`, `${SITE_URL}/admin/orders/${order.id}`);
    return NextResponse.json({ orderId: order.id, requiresPayment: false }, { headers: { "Cache-Control": "no-store" } });
  }

  if (testMode) {
    const { data: ok } = await db.rpc("confirm_order_payment", {
      p_order: order.id,
      p_payment_id: `TEST-${order.order_number}`,
      p_amount: order.total_halalas,
      p_method: "test",
    });
    if (ok !== true) return jsonError("ما قدرنا نأكد الطلب التجريبي.", 409);
    await notifyPaidOrder(order.id, "🧪 تجريبي — ");
    return NextResponse.json({ orderId: order.id, requiresPayment: false }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(
    { orderId: order.id, orderNumber: order.order_number, total: order.total_halalas, requiresPayment: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
