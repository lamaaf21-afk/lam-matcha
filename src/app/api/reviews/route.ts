import { NextResponse } from "next/server";
import { z } from "zod";
import { getDeviceCardForOrder } from "@/lib/card";
import { isSupabaseConfigured, SITE_URL } from "@/lib/env";
import { isSameOrigin, jsonError } from "@/lib/http";
import { notifyOwner } from "@/lib/notify";
import { CONFIRMED_STATUSES } from "@/lib/orders";
import { rateLimit } from "@/lib/ratelimit";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const schema = z.object({
  orderId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional().default(""),
  showName: z.boolean().default(false),
});

export async function POST(req: Request) {
  if (!isSupabaseConfigured) return jsonError("غير مفعّل", 503);
  if (!isSameOrigin(req)) return jsonError("طلب غير مسموح", 403);
  if (!(await rateLimit("review", 10, 3600))) return jsonError("محاولات كثيرة، حاول بعد شوي.", 429);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("اختر عدد النجوم");
  const { orderId, rating, comment, showName } = parsed.data;

  // التقييم فقط من نفس الجهاز اللي طلب، وعلى طلب مؤكد
  const card = await getDeviceCardForOrder(orderId);
  if (!card) return jsonError("ما لقينا طلبك على هذا الجهاز", 404);
  const db = createServiceClient();
  const { data: order } = await db
    .from("orders")
    .select("id,order_number,customer_name,status")
    .eq("id", orderId)
    .eq("card_id", card.id)
    .maybeSingle();
  if (!order || !CONFIRMED_STATUSES.includes(order.status)) return jsonError("الطلب غير مؤكد", 409);

  const { error } = await db.from("reviews").insert({
    order_id: order.id,
    card_id: card.id,
    customer_name: order.customer_name,
    show_name: showName,
    rating,
    comment: comment || null,
  });
  if (error) return jsonError(error.code === "23505" ? "قيّمت هذا الطلب من قبل، شكراً لك 💚" : "صار خطأ", error.code === "23505" ? 409 : 500);

  const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
  await db.from("notifications").insert({
    type: "new_review",
    title: `تقييم جديد ${stars}`,
    body: `${order.customer_name} — طلب #${order.order_number}${comment ? `: ${comment.slice(0, 120)}` : ""}`,
    order_id: order.id,
    card_id: card.id,
  });
  await notifyOwner(`تقييم جديد ${stars}`, `${order.customer_name}: ${comment || "بدون تعليق"}`, `${SITE_URL}/admin/reviews`);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
