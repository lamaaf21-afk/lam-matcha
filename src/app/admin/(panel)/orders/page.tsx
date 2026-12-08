import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Price } from "@/components/Price";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { CONFIRMED_STATUSES, STATUS_LABELS, type Order } from "@/lib/orders";

const FILTERS: Record<string, { label: string; statuses: string[] }> = {
  active: { label: "تحتاج تجهيز", statuses: ["paid", "free_confirmed", "preparing", "out_for_delivery"] },
  all: { label: "كل المؤكدة", statuses: CONFIRMED_STATUSES },
  completed: { label: "مكتملة", statuses: ["completed"] },
  pending: { label: "لم تُدفع", statuses: ["pending_payment"] },
  cancelled: { label: "ملغية", statuses: ["cancelled"] },
};

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { supabase } = await requireAdmin();
  const f = (await searchParams).f ?? "active";
  const filter = FILTERS[f] ?? FILTERS.active;
  const { data } = await supabase
    .from("orders")
    .select("*")
    .in("status", filter.statuses)
    .order("created_at", { ascending: false })
    .limit(300);
  const orders = (data ?? []) as Order[];

  return (
    <>
      <AutoRefresh />
      <h1 className="display" style={{ fontSize: 38, margin: "0 0 16px" }}>الطلبات</h1>
      <div className="chips" style={{ marginBottom: 16 }}>
        {Object.entries(FILTERS).map(([k, v]) => (
          <Link key={k} href={`/admin/orders?f=${k}`} className={`chip${k === f ? " active" : ""}`} style={{ textDecoration: "none" }}>{v.label}</Link>
        ))}
      </div>
      <div className="panel" style={{ overflowX: "auto" }}>
        {orders.length === 0 ? <p className="hint">ما فيه طلبات هنا.</p> : (
          <table className="table">
            <thead><tr><th>#</th><th>العميل</th><th>الجوال</th><th>المنتجات</th><th>الحالة</th><th>الوقت</th><th className="num">المبلغ</th><th /></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><b>#{o.order_number}</b></td>
                  <td>{o.customer_name}{o.is_free_cup && <span title="كوب مجاني"> 🎁</span>}</td>
                  <td dir="ltr" style={{ textAlign: "right" }}><a href={`tel:${o.phone}`}>{o.phone}</a></td>
                  <td className="hint">{o.items.map((i) => `${i.name}${i.options?.length ? ` (${i.options.map((x) => x.choice).join("، ")})` : ""} ×${i.qty}`).join(" · ")}</td>
                  <td><span className={`pill s-${o.status}`}>{STATUS_LABELS[o.status]}</span>{o.arrived_at && o.status !== "completed" ? <> <span className="pill s-paid">🚗 وصل</span></> : null} <span className="hint">{o.fulfillment === "delivery" ? "🛵 توصيل" : "🏠 استلام"}</span></td>
                  <td className="hint">{formatDate(o.created_at)}</td>
                  <td className="num"><Price halalas={o.total_halalas} /></td>
                  <td><Link href={`/admin/orders/${o.id}`} className="btn btn-light btn-sm">فتح / فاتورة</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
