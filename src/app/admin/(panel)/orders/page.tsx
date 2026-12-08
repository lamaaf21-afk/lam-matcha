import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Price } from "@/components/Price";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { CONFIRMED_STATUSES, STATUS_LABELS, type Order } from "@/lib/orders";

const FILTERS: Record<string, { label: string; statuses: string[] }> = {
  active: { label: "تحتاج تجهيز", statuses: ["paid", "free_confirmed", "preparing", "ready", "out_for_delivery"] },
  all: { label: "كل المؤكدة", statuses: CONFIRMED_STATUSES },
  completed: { label: "مكتملة", statuses: ["completed"] },
  pending: { label: "لم تُدفع", statuses: ["pending_payment"] },
  cancelled: { label: "ملغية", statuses: ["cancelled"] },
};

const TYPES: Record<string, string> = { all: "الكل", delivery: "🛵 توصيل", pickup: "🏠 استلام" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ f?: string; t?: string; fee?: string }> }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const f = sp.f && FILTERS[sp.f] ? sp.f : "active";
  const t = sp.t && TYPES[sp.t] ? sp.t : "all";
  const feeSel = sp.fee && /^\d+$/.test(sp.fee) ? Number(sp.fee) : null;
  const filter = FILTERS[f];
  let q = supabase.from("orders").select("*").in("status", filter.statuses);
  if (t !== "all") q = q.eq("fulfillment", t);
  const { data } = await q.order("created_at", { ascending: false }).limit(500);
  const all = (data ?? []) as Order[];

  // عدد طلبات التوصيل لكل سعر (10، 15، 20…)
  const byFee = new Map<number, number>();
  for (const o of all) if (o.fulfillment === "delivery") byFee.set(o.delivery_fee_halalas ?? 0, (byFee.get(o.delivery_fee_halalas ?? 0) ?? 0) + 1);
  const feeCounts = [...byFee.entries()].sort((a, b) => a[0] - b[0]);
  const deliveryCount = feeCounts.reduce((n, [, c]) => n + c, 0);
  const orders = t === "delivery" && feeSel !== null ? all.filter((o) => (o.delivery_fee_halalas ?? 0) === feeSel) : all;
  const href = (p: { f?: string; t?: string; fee?: number | null }) => {
    const u = new URLSearchParams({ f: p.f ?? f, t: p.t ?? t });
    if (p.fee !== undefined && p.fee !== null) u.set("fee", String(p.fee));
    return `/admin/orders?${u}`;
  };

  return (
    <>
      <AutoRefresh />
      <h1 className="display" style={{ fontSize: 38, margin: "0 0 16px" }}>الطلبات</h1>
      <div className="chips" style={{ marginBottom: 16 }}>
        {Object.entries(FILTERS).map(([k, v]) => (
          <Link key={k} href={href({ f: k })} className={`chip${k === f ? " active" : ""}`} style={{ textDecoration: "none" }}>{v.label}</Link>
        ))}
      </div>
      <div className="chips" style={{ marginBottom: 16 }}>
        {Object.entries(TYPES).map(([k, v]) => (
          <Link key={k} href={href({ t: k })} className={`chip${k === t ? " active" : ""}`} style={{ textDecoration: "none" }}>{v}</Link>
        ))}
      </div>
      {t !== "pickup" && deliveryCount > 0 && (
        <div className="stats" style={{ marginBottom: 16 }}>
          <Link href={href({ t: "delivery" })} className="stat" style={{ textDecoration: "none", color: "inherit", outline: t === "delivery" && feeSel === null ? "3px solid var(--matcha)" : undefined }}>
            <span className="hint">كل التوصيل</span>
            <b style={{ fontSize: 30 }}>{deliveryCount}</b>
          </Link>
          {feeCounts.map(([fee, c]) => (
            <Link key={fee} href={href({ t: "delivery", fee })} className="stat" style={{ textDecoration: "none", color: "inherit", outline: t === "delivery" && feeSel === fee ? "3px solid var(--matcha)" : undefined }}>
              <span className="hint">توصيل بـ <Price halalas={fee} /></span>
              <b style={{ fontSize: 30 }}>{c}</b>
            </Link>
          ))}
        </div>
      )}
      <div className="panel" style={{ overflowX: "auto" }}>
        {orders.length === 0 ? <p className="hint">ما فيه طلبات هنا.</p> : (
          <table className="table">
            <thead><tr><th>#</th><th>العميل</th><th>الجوال</th><th>المنتجات</th><th>الحالة</th><th>الوقت</th><th className="num">التوصيل</th><th className="num">المبلغ</th><th /></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><b>#{o.order_number}</b></td>
                  <td>{o.customer_name}{o.is_free_cup && <span title="كوب مجاني"> 🎁</span>}</td>
                  <td dir="ltr" style={{ textAlign: "right" }}><a href={`tel:${o.phone}`}>{o.phone}</a></td>
                  <td className="hint">{o.items.map((i) => `${i.name}${i.options?.length ? ` (${i.options.map((x) => x.choice).join("، ")})` : ""} ×${i.qty}`).join(" · ")}</td>
                  <td><span className={`pill s-${o.status}`}>{STATUS_LABELS[o.status]}</span>{o.arrived_at && o.status !== "completed" ? <> <span className="pill s-paid">🚗 وصل</span></> : null} <span className="hint">{o.fulfillment === "delivery" ? "🛵 توصيل" : "🏠 استلام"}</span></td>
                  <td className="hint">{formatDate(o.created_at)}</td>
                  <td className="num">{o.fulfillment === "delivery" ? <Price halalas={o.delivery_fee_halalas ?? 0} /> : <span className="hint">—</span>}</td>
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
