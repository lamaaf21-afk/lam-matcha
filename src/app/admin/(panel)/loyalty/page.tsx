import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";

export default async function LoyaltyAdmin() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase
    .from("loyalty_cards")
    .select("id,customer_name,phone,stamps,lifetime_stamps,free_cups_redeemed,updated_at")
    .order("stamps", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(500);
  return (
    <>
      <h1 className="display" style={{ fontSize: 38, margin: "0 0 16px" }}>بطاقات الولاء</h1>
      <div className="panel" style={{ overflowX: "auto" }}>
        <table className="table">
          <thead><tr><th>العميل</th><th>الجوال</th><th>الأختام الحالية</th><th>كل الأختام</th><th>أكواب مجانية</th><th>آخر نشاط</th></tr></thead>
          <tbody>
            {(data ?? []).map((c) => (
              <tr key={c.id}>
                <td>{c.customer_name ?? "—"}</td>
                <td dir="ltr" style={{ textAlign: "right" }}>{c.phone ?? "—"}</td>
                <td><b>{c.stamps}/6</b> {c.stamps >= 6 && <span className="pill s-paid">يستحق كوب مجاني</span>}</td>
                <td>{c.lifetime_stamps}</td>
                <td>{c.free_cups_redeemed}</td>
                <td className="hint">{formatDate(c.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
