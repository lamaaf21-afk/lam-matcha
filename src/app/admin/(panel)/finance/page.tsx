import Link from "next/link";
import { Price } from "@/components/Price";
import { requireAdmin } from "@/lib/admin";
import { buildMonth } from "@/lib/finance";
import { getSettings } from "@/lib/settings";
import { saveFeesAction } from "../../actions";

function shift(m: string, by: number) {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  const pct = Number(settings.feePercent) || 0;
  const fixed = Number(settings.feeFixed) || 0;
  const r = await buildMonth(supabase, (await searchParams).m, pct, fixed);
  const shown = r.rows.filter((x) => x.orders > 0 || x.freeCups > 0);

  return (
    <>
      <div className="row" style={{ marginBottom: 6, flexWrap: "wrap" }}>
        <h1 className="display" style={{ fontSize: 38, margin: 0 }}>الموازنة المالية</h1>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Link className="btn btn-light btn-sm" href={`/admin/finance?m=${shift(r.month, -1)}`}>→ الشهر السابق</Link>
          <b dir="ltr">{r.month}</b>
          <Link className="btn btn-light btn-sm" href={`/admin/finance?m=${shift(r.month, 1)}`}>الشهر التالي ←</Link>
        </div>
      </div>
      <p className="hint" style={{ marginTop: 0 }}>
        طابقي هالأرقام مع كشف بوابة الدفع وكشف حسابك البنكي. الرسوم هنا <b>تقديرية</b> حسب النسبة اللي تحطينها تحت، والمرجع النهائي كشف البوابة.
      </p>

      <div className="stats">
        <div className="stat"><span>إجمالي المدفوع</span><b><Price halalas={r.total.gross} /></b><small className="hint">{r.total.orders} طلب مدفوع</small></div>
        <div className="stat"><span>Apple Pay</span><b><Price halalas={r.total.applepay} /></b></div>
        <div className="stat"><span>بطاقة (مدى / فيزا / ماستر)</span><b><Price halalas={r.total.card} /></b></div>
        <div className="stat"><span>رسوم البوابة (تقديرية)</span><b><Price halalas={r.total.fees} /></b></div>
        <div className="stat" style={{ background: "#e3f2d2" }}><span>الصافي المتوقع في بنكك</span><b><Price halalas={r.total.net} /></b></div>
        <div className="stat"><span>أكواب مجانية</span><b>{r.total.freeCups}</b><small className="hint">بدون دخل</small></div>
      </div>
      {r.cancelledPaid > 0 && (
        <div className="alert" style={{ marginBottom: 16 }}>
          فيه طلبات مدفوعة انلغت بقيمة <Price halalas={r.cancelledPaid} /> وما انحسبت فوق. إذا رجّعتي فلوسها للعميل، سوّي الاسترجاع من لوحة بوابة الدفع.
        </div>
      )}

      <section className="panel" style={{ overflowX: "auto", marginBottom: 20 }}>
        <div className="row" style={{ marginBottom: 12 }}>
          <h2 className="display" style={{ fontSize: 24, margin: 0 }}>التفاصيل اليومية</h2>
          <a className="btn btn-sm" href={`/admin/finance-export?m=${r.month}`}>⬇ تحميل Excel (CSV)</a>
        </div>
        {shown.length === 0 ? <p className="hint">ما فيه مبيعات في هالشهر.</p> : (
          <table className="table">
            <thead><tr><th>اليوم</th><th className="num">الطلبات</th><th className="num">Apple Pay</th><th className="num">بطاقة</th><th className="num">الإجمالي</th><th className="num">الرسوم</th><th className="num">الصافي</th><th className="num">مجاني</th></tr></thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.day}>
                  <td dir="ltr" style={{ textAlign: "right" }}>{x.day}</td>
                  <td className="num">{x.orders}</td>
                  <td className="num"><Price halalas={x.applepay} /></td>
                  <td className="num"><Price halalas={x.card + x.other} /></td>
                  <td className="num"><Price halalas={x.gross} /></td>
                  <td className="num">− <Price halalas={x.fees} /></td>
                  <td className="num"><b><Price halalas={x.net} /></b></td>
                  <td className="num">{x.freeCups || ""}</td>
                </tr>
              ))}
              <tr style={{ fontWeight: 800 }}>
                <td>المجموع</td><td className="num">{r.total.orders}</td><td className="num"><Price halalas={r.total.applepay} /></td>
                <td className="num"><Price halalas={r.total.card + r.total.other} /></td><td className="num"><Price halalas={r.total.gross} /></td>
                <td className="num">− <Price halalas={r.total.fees} /></td><td className="num"><Price halalas={r.total.net} /></td><td className="num">{r.total.freeCups}</td>
              </tr>
            </tbody>
          </table>
        )}
      </section>

      <form action={saveFeesAction} className="panel" style={{ maxWidth: 620 }}>
        <h2 className="display" style={{ fontSize: 22, margin: "0 0 8px" }}>رسوم بوابة الدفع</h2>
        <p className="hint" style={{ marginTop: 0 }}>اكتبي الرسوم المكتوبة في عقدك مع البوابة عشان يطلع الصافي قريب من الواقع.</p>
        <div className="grid-2">
          <div className="field"><label>النسبة لكل عملية %</label><input name="feePercent" type="number" step="0.01" min="0" max="20" defaultValue={settings.feePercent} dir="ltr" /></div>
          <div className="field"><label>مبلغ ثابت لكل عملية (ريال)</label><input name="feeFixed" type="number" step="0.01" min="0" max="20" defaultValue={settings.feeFixed} dir="ltr" /></div>
        </div>
        <button className="btn btn-sm">حفظ</button>
      </form>
    </>
  );
}
