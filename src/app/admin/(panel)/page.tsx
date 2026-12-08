import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Price } from "@/components/Price";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { CONFIRMED_STATUSES, STATUS_LABELS, type Order } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import { markNotificationsReadAction, toggleMaintenanceAction, toggleStoreAction } from "../actions";
import { TestNotifyButton } from "@/components/admin/TestNotifyButton";

const ICONS: Record<string, string> = { new_order: "🧾", free_cup_order: "🎁", free_cup_earned: "🎉", stamp_added: "💚", new_review: "⭐" };

export default async function Dashboard() {
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  // بداية اليوم بتوقيت الرياض (UTC+3)
  const H3 = 3 * 60 * 60 * 1000;
  const todayIso = new Date(Math.floor((Date.now() + H3) / 86400000) * 86400000 - H3).toISOString();

  const [{ data: confirmed }, { data: notifications }, { count: cardsCount }, { count: fullCards }] = await Promise.all([
    supabase.from("orders").select("id,order_number,customer_name,phone,total_halalas,status,is_free_cup,created_at,items").in("status", CONFIRMED_STATUSES).order("created_at", { ascending: false }).limit(1000),
    supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(25),
    supabase.from("loyalty_cards").select("id", { count: "exact", head: true }),
    supabase.from("loyalty_cards").select("id", { count: "exact", head: true }).gte("stamps", 6),
  ]);
  const orders = (confirmed ?? []) as Order[];
  const today = orders.filter((o) => o.created_at >= todayIso);
  const sum = (list: Order[]) => list.reduce((s, o) => s + o.total_halalas, 0);
  const cups = (list: Order[]) => list.reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0);
  const open = orders.filter((o) => o.status === "paid" || o.status === "free_confirmed" || o.status === "preparing" || o.status === "ready" || o.status === "out_for_delivery");

  return (
    <>
      <AutoRefresh />
      <div className="row" style={{ marginBottom: 20 }}>
        <h1 className="display" style={{ fontSize: 38, margin: 0 }}>أهلاً 👋</h1>
        <span className="hint">تتحدث تلقائياً كل ٣٠ ثانية</span>
      </div>

      <StoreToggle open={settings.storeOpen} openLabel={settings.openLabel} closedLabel={settings.closedLabel} />
      <form action={toggleMaintenanceAction} className={`store-toggle ${settings.maintenanceMode ? "is-closed" : ""}`} style={{ marginTop: 12 }}>
        <input type="hidden" name="on" value={settings.maintenanceMode ? "0" : "1"} />
        <div>
          <div className="hint" style={{ color: "inherit", opacity: 0.8 }}>وضع الصيانة 🛠️</div>
          <b style={{ fontSize: 18 }}>{settings.maintenanceMode ? "شغّال — الزبائن يشوفون صفحة الصيانة، وانتِ بس تشوفين الموقع" : "مطفّي — الموقع ظاهر للكل"}</b>
        </div>
        <button className={settings.maintenanceMode ? "btn btn-green" : "btn btn-light"}>{settings.maintenanceMode ? "افتح الموقع للناس" : "قفّل الموقع للصيانة"}</button>
      </form>

      <div className="stats">
        <div className="stat"><span>طلبات اليوم</span><b>{today.length}</b></div>
        <div className="stat"><span>مبيعات اليوم</span><b><Price halalas={sum(today)} /></b></div>
        <div className="stat"><span>طلبات تحتاج تجهيز</span><b>{open.length}</b></div>
        <div className="stat"><span>كل الطلبات المؤكدة</span><b>{orders.length}</b></div>
        <div className="stat"><span>إجمالي المبيعات</span><b><Price halalas={sum(orders)} /></b></div>
        <div className="stat"><span>أكواب مباعة</span><b>{cups(orders)}</b></div>
        <div className="stat"><span>بطاقات ولاء</span><b>{cardsCount ?? 0}</b></div>
        <div className="stat"><span>يستحقون كوب مجاني</span><b>{fullCards ?? 0}</b></div>
      </div>

      <div className="admin-grid">
        <section className="panel">
          <div className="row" style={{ marginBottom: 12 }}>
            <h2 className="display" style={{ fontSize: 24, margin: 0 }}>التنبيهات</h2>
            <form action={markNotificationsReadAction}><button className="btn btn-light btn-sm">تعليم الكل كمقروء</button></form>
          </div>
          <div style={{ marginBottom: 12 }}><TestNotifyButton /></div>
          {(notifications ?? []).length === 0 && <p className="hint">ما فيه تنبيهات بعد.</p>}
          <ul className="notif-list">
            {(notifications ?? []).map((n) => (
              <li key={n.id} className={n.read ? "" : "unread"}>
                <span className="notif-icon">{ICONS[n.type] ?? "•"}</span>
                <div>
                  <strong>{n.title}</strong>
                  <div className="hint">{n.body}</div>
                  <div className="hint">{formatDate(n.created_at)}{n.order_id && <> · <Link href={`/admin/orders/${n.order_id}`}>عرض الطلب</Link></>}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="row" style={{ marginBottom: 12 }}>
            <h2 className="display" style={{ fontSize: 24, margin: 0 }}>آخر الطلبات</h2>
            <Link href="/admin/orders" className="btn btn-light btn-sm">الكل</Link>
          </div>
          <table className="table">
            <tbody>
              {orders.slice(0, 10).map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/admin/orders/${o.id}`}>#{o.order_number}</Link></td>
                  <td>{o.customer_name}{o.is_free_cup && " 🎁"}</td>
                  <td><span className={`pill s-${o.status}`}>{STATUS_LABELS[o.status]}</span></td>
                  <td className="num"><Price halalas={o.total_halalas} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}

function StoreToggle({ open, openLabel, closedLabel }: { open: boolean; openLabel: string; closedLabel: string }) {
  return (
    <form action={toggleStoreAction} className={`store-toggle ${open ? "is-open" : "is-closed"}`}>
      <input type="hidden" name="open" value={open ? "0" : "1"} />
      <div>
        <div className="hint" style={{ color: "inherit", opacity: 0.8 }}>حالة المتجر الحين</div>
        <b style={{ fontSize: 22 }}>{open ? `🟢 ${openLabel} — نستقبل الطلبات` : `🔴 ${closedLabel} — الطلبات متوقفة`}</b>
      </div>
      <button className={open ? "btn btn-light" : "btn btn-green"}>{open ? "أغلق الطلبات" : "افتح الطلبات"}</button>
    </form>
  );
}
