import "server-only";
import { fetchPayment } from "@/lib/moyasar";
import { notifyOwner, orderLines } from "@/lib/notify";
import { SITE_URL } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export type OrderItem = { product_id: string; name: string; unit_halalas: number; qty: number; options?: { group: string; choice: string }[] };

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
  created_at: string;
};

export const CONFIRMED_STATUSES = ["paid", "free_confirmed", "preparing", "completed"];

export const STATUS_LABELS: Record<string, string> = {
  pending_payment: "بانتظار الدفع",
  paid: "مدفوع",
  free_confirmed: "كوب مجاني",
  preparing: "قيد التحضير",
  completed: "جاهز / مكتمل",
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
  if (ok === true) {
    const { data: order } = await db.from("orders").select("order_number,customer_name,phone,total_halalas,is_free_cup,items,notes").eq("id", orderId).single();
    if (order) {
      await notifyOwner(
        `${order.is_free_cup ? "طلب كوب مجاني" : "طلب جديد مدفوع"} #${order.order_number}`,
        `${orderLines(order.items, order.notes)}\n${order.customer_name} — ${order.phone} — ${(order.total_halalas / 100).toFixed(2)} ر.س`,
        `${SITE_URL}/admin/orders/${orderId}`,
      );
    }
  }
  return true;
}
