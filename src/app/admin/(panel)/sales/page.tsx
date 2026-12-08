import { BarChart } from "@/components/admin/BarChart";
import { Price } from "@/components/Price";
import { requireAdmin } from "@/lib/admin";
import { formatSAR } from "@/lib/format";
import { CONFIRMED_STATUSES, type Order } from "@/lib/orders";

const H3 = 3 * 60 * 60 * 1000; // توقيت الرياض
const DAY = 86400000;
const riyadhDay = (iso: string) => new Date(Date.parse(iso) + H3).toISOString().slice(0, 10);
const riyadhHour = (iso: string) => new Date(Date.parse(iso) + H3).getUTCHours();

function Growth({ now, prev }: { now: number; prev: number }) {
  if (prev === 0) return <span className="growth flat">{now > 0 ? "جديد" : "—"}</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  return (
    <span className={`growth ${pct > 0 ? "up" : pct < 0 ? "down" : "flat"}`} dir="ltr">
      {pct > 0 ? "▲" : pct < 0 ? "▼" : "•"} {Math.abs(pct)}%
    </span>
  );
}

export default async function SalesPage() {
  const { supabase } = await requireAdmin();
  const since = new Date(Date.now() - 70 * DAY).toISOString();
  const { data } = await supabase
    .from("orders")
    .select("id,total_halalas,items,is_free_cup,created_at")
    .in("status", CONFIRMED_STATUSES)
    .or("payment_method.is.null,payment_method.neq.test") // الطلبات التجريبية ما تنحسب
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(10000);
  const orders = (data ?? []) as Pick<Order, "id" | "total_halalas" | "items" | "is_free_cup" | "created_at">[];

  const now = Date.now();
  const sumRange = (from: number, to: number) => {
    const list = orders.filter((o) => {
      const t = Date.parse(o.created_at);
      return t >= from && t < to;
    });
    return { revenue: list.reduce((s, o) => s + o.total_halalas, 0), count: list.length, cups: list.reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0) };
  };
  const week = sumRange(now - 7 * DAY, now + 1);
  const prevWeek = sumRange(now - 14 * DAY, now - 7 * DAY);
  const month = sumRange(now - 30 * DAY, now + 1);
  const prevMonth = sumRange(now - 60 * DAY, now - 30 * DAY);
  const avg = month.count ? Math.round(month.revenue / month.count) : 0;
  const prevAvg = prevMonth.count ? Math.round(prevMonth.revenue / prevMonth.count) : 0;

  // آخر ٣٠ يوم
  const days: { key: string; revenue: number; count: number }[] = [];
  for (let i = 29; i >= 0; i--) days.push({ key: new Date(now + H3 - i * DAY).toISOString().slice(0, 10), revenue: 0, count: 0 });
  const dayIdx = new Map(days.map((d, i) => [d.key, i]));
  for (const o of orders) {
    const i = dayIdx.get(riyadhDay(o.created_at));
    if (i !== undefined) {
      days[i].revenue += o.total_halalas;
      days[i].count += 1;
    }
  }

  // الأكثر مبيعاً + الخيارات + أوقات الذروة (آخر ٣٠ يوم)
  const recent = orders.filter((o) => Date.parse(o.created_at) >= now - 30 * DAY);
  const products = new Map<string, { qty: number; revenue: number }>();
  const options = new Map<string, Map<string, number>>();
  const hours = Array.from({ length: 24 }, () => 0);
  for (const o of recent) {
    hours[riyadhHour(o.created_at)] += 1;
    for (const it of o.items) {
      const p = products.get(it.name) ?? { qty: 0, revenue: 0 };
      p.qty += it.qty;
      p.revenue += it.unit_halalas * it.qty;
      products.set(it.name, p);
      for (const op of it.options ?? []) {
        const g = options.get(op.group) ?? new Map<string, number>();
        g.set(op.choice, (g.get(op.choice) ?? 0) + it.qty);
        options.set(op.group, g);
      }
    }
  }
  const top = [...products.entries()].sort((a, b) => b[1].qty - a[1].qty);
  const topMax = Math.max(1, ...top.map(([, v]) => v.qty));
  const freeCups = recent.filter((o) => o.is_free_cup).length;
  const firstHour = hours.findIndex((h) => h > 0);
  const lastHour = 23 - [...hours].reverse().findIndex((h) => h > 0);
  const hourRange = firstHour === -1 ? [] : hours.slice(firstHour, lastHour + 1).map((v, i) => ({ h: firstHour + i, v }));
  const peak = hourRange.reduce((b, x) => (x.v > b.v ? x : b), { h: -1, v: 0 });

  return (
    <>
      <h1 className="display" style={{ fontSize: 38, margin: "0 0 6px" }}>المبيعات والتحليلات</h1>
      <p className="hint" style={{ marginTop: 0 }}>تظهر لك أنتِ فقط. الأرقام من الطلبات المؤكدة (مدفوعة أو كوب مجاني) بتوقيت الرياض.</p>

      <div className="stats">
        <div className="stat"><span>مبيعات آخر ٧ أيام</span><b><Price halalas={week.revenue} /></b><Growth now={week.revenue} prev={prevWeek.revenue} /><small className="hint">مقارنة بالأسبوع اللي قبله</small></div>
        <div className="stat"><span>مبيعات آخر ٣٠ يوم</span><b><Price halalas={month.revenue} /></b><Growth now={month.revenue} prev={prevMonth.revenue} /><small className="hint">مقارنة بالشهر اللي قبله</small></div>
        <div className="stat"><span>طلبات آخر ٣٠ يوم</span><b>{month.count}</b><Growth now={month.count} prev={prevMonth.count} /></div>
        <div className="stat"><span>متوسط قيمة الطلب</span><b><Price halalas={avg} /></b><Growth now={avg} prev={prevAvg} /></div>
        <div className="stat"><span>أكواب مباعة (٣٠ يوم)</span><b>{month.cups}</b><Growth now={month.cups} prev={prevMonth.cups} /></div>
        <div className="stat"><span>أكواب مجانية (٣٠ يوم)</span><b>{freeCups}</b></div>
      </div>

      <section className="panel" style={{ marginBottom: 20 }}>
        <h2 className="display" style={{ fontSize: 24, margin: "0 0 4px" }}>نمو المبيعات اليومي</h2>
        <p className="hint" style={{ marginTop: 0 }}>آخر ٣٠ يوم — مرّري على العمود لتشوفين تفاصيل اليوم.</p>
        <BarChart
          data={days.map((d) => ({ label: d.key.slice(8), value: d.revenue, tip: `${d.key}: ${formatSAR(d.revenue)} · ${d.count} طلب` }))}
          format={(v) => formatSAR(Math.round(v))}
          labelEvery={3}
        />
        <details style={{ marginTop: 12 }}>
          <summary className="hint" style={{ cursor: "pointer" }}>عرض كجدول</summary>
          <table className="table">
            <thead><tr><th>اليوم</th><th className="num">الطلبات</th><th className="num">المبيعات</th></tr></thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.key}><td dir="ltr" style={{ textAlign: "right" }}>{d.key}</td><td className="num">{d.count}</td><td className="num"><Price halalas={d.revenue} /></td></tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <div className="admin-grid">
        <section className="panel">
          <h2 className="display" style={{ fontSize: 24, margin: "0 0 12px" }}>الأكثر مبيعاً (٣٠ يوم)</h2>
          {top.length === 0 ? <p className="hint">ما فيه مبيعات بعد.</p> : (
            <ol className="rank">
              {top.map(([name, v], i) => (
                <li key={name}>
                  <div className="row"><b>{i + 1}. {name}</b><span>{v.qty} كوب · <Price halalas={v.revenue} /></span></div>
                  <div className="meter"><i style={{ width: `${(v.qty / topMax) * 100}%` }} /></div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel">
          <h2 className="display" style={{ fontSize: 24, margin: "0 0 12px" }}>اختيارات العملاء</h2>
          {options.size === 0 ? <p className="hint">تظهر هنا لما تنباع منتجات فيها خيارات (مثل نوع الحليب).</p> : (
            [...options.entries()].map(([group, choices]) => {
              const total = [...choices.values()].reduce((a, b) => a + b, 0);
              return (
                <div key={group} style={{ marginBottom: 16 }}>
                  <b>{group}</b>
                  <ol className="rank">
                    {[...choices.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => (
                      <li key={c}>
                        <div className="row"><span>{c}</span><span>{n} · {Math.round((n / total) * 100)}%</span></div>
                        <div className="meter"><i style={{ width: `${(n / total) * 100}%` }} /></div>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })
          )}
        </section>
      </div>

      <section className="panel" style={{ marginTop: 20 }}>
        <h2 className="display" style={{ fontSize: 24, margin: "0 0 4px" }}>أوقات الذروة</h2>
        <p className="hint" style={{ marginTop: 0 }}>
          {peak.h >= 0 ? `أكثر ساعة فيها طلبات: ${peak.h}:00 — ${peak.v} طلب (آخر ٣٠ يوم)` : "تظهر بعد أول طلبات."}
        </p>
        {hourRange.length > 0 && (
          <BarChart
            height={140}
            data={hourRange.map((x) => ({ label: `${x.h}`, value: x.v, tip: `${x.h}:00 — ${x.v} طلب` }))}
            format={(v) => String(Math.round(v))}
          />
        )}
      </section>
    </>
  );
}
