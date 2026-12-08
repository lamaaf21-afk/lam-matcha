import { notFound } from "next/navigation";
import { Price } from "@/components/Price";
import { PrintButton } from "@/components/PrintButton";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { addressMapUrl, addressText, STATUS_LABELS, type Order } from "@/lib/orders";
import { uuidSchema } from "@/lib/validation";
import { updateOrderStatusAction } from "../../../actions";

const METHOD: Record<string, string> = { applepay: "Apple Pay", creditcard: "بطاقة", free_cup: "كوب مجاني (ختم الولاء)", test: "🧪 طلب تجريبي (بدون دفع)" };

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; err?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const { data } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as Order;
  const { data: card } = o.card_id
    ? await supabase.from("loyalty_cards").select("stamps,lifetime_stamps,free_cups_redeemed").eq("id", o.card_id).maybeSingle()
    : { data: null };

  return (
    <>
      <div className="row no-print" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        <h1 className="display" style={{ fontSize: 36, margin: 0 }}>طلب #{o.order_number}</h1>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {o.status !== "pending_payment" && (
            <form action={updateOrderStatusAction} style={{ display: "flex", gap: 8 }}>
              <input type="hidden" name="id" value={o.id} />
              <select key={o.status} name="status" defaultValue={o.status} className="input" style={{ width: "auto", padding: "8px 12px" }}>
                {["paid", "free_confirmed", "preparing", ...(o.fulfillment === "delivery" ? ["out_for_delivery"] : ["ready"]), "completed", "cancelled"].map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
              <button className="btn btn-light btn-sm">تحديث الحالة</button>
            </form>
          )}
          <PrintButton />
        </div>
      </div>

      {o.is_free_cup && <div className="alert ok no-print" style={{ marginBottom: 16 }}>🎁 هذا طلب كوب مجاني — العميل استخدم ٦ أختام.</div>}
      {o.arrived_at && <div className="alert ok no-print" style={{ marginBottom: 16 }}>🚗 العميل وصل الساعة {formatDate(o.arrived_at)}</div>}
      {sp.saved && <div className="alert ok no-print" style={{ marginBottom: 16 }}>✓ تم تحديث الحالة إلى «{STATUS_LABELS[o.status]}». صفحة العميل تتحدث خلال ثواني.</div>}
      {sp.err && <div className="alert no-print" style={{ marginBottom: 16 }}>ما تحدثت الحالة. حدثي الصفحة وجربي مرة ثانية، وإذا تكرر قولي لي.</div>}
      {o.status === "pending_payment" && <div className="alert no-print" style={{ marginBottom: 16 }}>هذا الطلب ما انْدفع — لا تجهّزه.</div>}

      <article className="invoice panel">
        <header className="row">
          <img src="/brand/logo.png" alt="LAM MATCHA" style={{ width: 90 }} />
          <div style={{ textAlign: "left" }}>
            <h2 className="display" style={{ margin: 0, fontSize: 26 }}>فاتورة</h2>
            <div dir="ltr">#{o.order_number}</div>
            <div className="hint">{formatDate(o.created_at)}</div>
          </div>
        </header>
        <hr />
        <div className="invoice-meta">
          <div><span className="hint">العميل</span><br /><b>{o.customer_name}</b></div>
          <div><span className="hint">الجوال</span><br /><b dir="ltr">{o.phone}</b></div>
          <div><span className="hint">الحالة</span><br /><b>{STATUS_LABELS[o.status]}</b></div>
          <div><span className="hint">طريقة الدفع</span><br /><b>{METHOD[o.payment_method ?? ""] ?? o.payment_method ?? "—"}</b></div>
        </div>
        <div className="fulfill-summary" style={{ margin: "12px 0" }}>{o.fulfillment === "delivery" ? "🛵 طلب توصيل" : "🏠 استلام من المنزل"}</div>
        {o.fulfillment === "delivery" && o.address && (
          <p style={{ margin: "0 0 12px" }}>
            <span className="hint">العنوان:</span> <b>{addressText(o.address)}</b>
            {o.address.driverNote && <><br /><span className="hint">ملاحظة للمندوب:</span> <b>{o.address.driverNote}</b></>}
            {addressMapUrl(o.address) && <><br /><a href={addressMapUrl(o.address)!} target="_blank" rel="noopener noreferrer">📍 افتح الموقع في خرائط قوقل</a></>}
          </p>
        )}
        {o.notes && <p><span className="hint">ملاحظات العميل:</span> <b>{o.notes}</b></p>}
        <table className="table">
          <thead><tr><th>المنتج</th><th className="num">الكمية</th><th className="num">السعر</th><th className="num">المجموع</th></tr></thead>
          <tbody>
            {o.items.map((it, i) => (
              <tr key={i}>
                <td>{it.name}{it.options?.length ? <div className="hint">{it.options.map((x) => `${x.group}: ${x.choice}`).join(" · ")}</div> : null}</td>
                <td className="num">{it.qty}</td>
                <td className="num"><Price halalas={it.unit_halalas} /></td>
                <td className="num"><Price halalas={it.unit_halalas * it.qty} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="invoice-totals">
          <div className="row"><span>المجموع الفرعي</span><Price halalas={o.subtotal_halalas} /></div>
          {(o.delivery_fee_halalas ?? 0) > 0 && <div className="row"><span>رسوم التوصيل</span><span><Price halalas={o.delivery_fee_halalas ?? 0} /></span></div>}
          {o.discount_halalas > 0 && <div className="row"><span>خصم الكوب المجاني</span><span>− <Price halalas={o.discount_halalas} /></span></div>}
          <div className="row total"><span>الإجمالي</span><Price halalas={o.total_halalas} /></div>
        </div>
        {o.payment_id && <p className="hint" dir="ltr" style={{ textAlign: "right" }}>Payment ID: {o.payment_id}</p>}
        <p className="latin" style={{ textAlign: "center", fontWeight: 900, color: "var(--forest)" }}>SIP OF HAPPINESS 💚</p>
      </article>

      {card && (
        <div className="panel no-print" style={{ marginTop: 16 }}>
          <b>بطاقة ولاء العميل:</b> {card.stamps}/6 أختام حالياً · {card.lifetime_stamps} ختم إجمالاً · {card.free_cups_redeemed} كوب مجاني مستخدم
          {o.stamp_added && " · تمت إضافة ختم على هذا الطلب ✓"}
        </div>
      )}
    </>
  );
}
