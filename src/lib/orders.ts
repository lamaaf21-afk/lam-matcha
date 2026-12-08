import "server-only";
import { fetchPayment } from "@/lib/moyasar";
import { deliveryLines, notifyOwner, orderLines } from "@/lib/notify";
import { SITE_URL } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export type OrderItem = { product_id: string; name: string; unit_halalas: number; qty: number; options?: { group: string; choice: string }[] };

export type DeliveryAddress = {
  district: string;
  street: string;
  unit?: string;
  shortAddress?: string;
  driverNote?: string;
  mapLink?: string;
  lat?: number;
  lng?: number;
};

/** رابط خرائط قوقل لعنوان التوصيل */
export function addressMapUrl(a: DeliveryAddress | null | undefined) {
  if (!a) return null;
  if (a.mapLink) return a.mapLink;
  if (typeof a.lat !== "number" || typeof a.lng !== "number") return null;
  return `https://www.google.com/maps?q=${a.lat.toFixed(6)},${a.lng.toFixed(6)}`;
}

export function addressText(a: DeliveryAddress | null | undefined) {
  if (!a) return "";
  return [a.district, a.street, a.unit, a.shortAddress].filter(Boolean).join("، ");
}

export type Order = {
  id: string;
  order_number: number;
  card_id: string | null;
  customer_name: string;
  phone: string;
  notes: string | null;
  items: OrderItem[];
  subtotal_halalas: number;
  discount_halalas: number;
  total_halalas: number;
  currency: string;
  status: string;
  is_free_cup: boolean;
  payment_id: string | null;
  payment_method: string | null;
  paid_at: string | null;
  stamp_added: boolean;
  arrived_at?: string | null;
  fulfillment?: "pickup" | "delivery";
  delivery_fee_halalas?: number;
  address?: DeliveryAddress | null;
  created_at: string;
};

export const CONFIRMED_STATUSES = ["paid", "free_confirmed", "preparing", "ready", "out_for_delivery", "completed"];

export const STATUS_LABELS: Record<string, string> = {
  pending_payment: "بانتظار الدفع",
  paid: "مدفوع",
  free_confirmed: "كوب مجاني",
  preparing: "قيد التحضير",
  ready: "جاهز للاستلام 🔔",
  out_for_delivery: "بالطريق 🛵",
  completed: "مكتمل (تسلّم طلبه)",
  cancelled: "ملغي",
};

/**
 * يتحقق من الدفع عند ميسر ثم يؤكد الطلب. يُستدعى من صفحة الرجوع ومن الـ webhook،
 * والتأكيد ذرّي في قاعدة البيانات فما يتكرر حتى لو وصل من الاثنين.
 */
export async function confirmPaymentForOrder(orderId: string, paymentId: string): Promise<boolean> {
  const payment = await fetchPayment(paymentId);
  if (!payment) return false;
  if (payment.status !== "paid") return false;
  if (payment.currency !== "SAR") return false;
  if (payment.metadata?.order_id !== orderId) return false;

  const db = createServiceClient();
  const { data: ok, error } = await db.rpc("confirm_order_payment", {
    p_order: orderId,
    p_payment_id: payment.id,
    p_amount: payment.amount,
    p_method: payment.source?.type ?? null,
  });
  if (error) {
    console.error("confirm_order_payment", error.message);
    return false;
  }
  if (ok === true) await notifyPaidOrder(orderId);
  return true;
}

/** إشعار تيليجرام لطلب مدفوع (أو طلب تجريبي) */
export async function notifyPaidOrder(orderId: string, tag = "") {
  const db = createServiceClient();
  const { data: order } = await db.from("orders").select("order_number,customer_name,phone,total_halalas,is_free_cup,items,notes,fulfillment,address").eq("id", orderId).single();
  if (!order) return;
  await notifyOwner(
    `${tag}${order.fulfillment === "delivery" ? "🛵 طلب توصيل" : "🏠 طلب استلام"}${order.is_free_cup ? " (كوب مجاني)" : ""} مدفوع #${order.order_number}`,
    `${orderLines(order.items, order.notes)}\n${order.customer_name} — ${order.phone} — ${(order.total_halalas / 100).toFixed(2)} ر.س${deliveryLines(order.fulfillment, order.address)}`,
    `${SITE_URL}/admin/orders/${orderId}`,
  );
}
