import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { moderateReviewAction } from "../../actions";

const TABS: Record<string, string> = { pending: "جديدة (مخفية)", published: "منشورة", hidden: "مخفية" };

function Op({ id, op, label, danger }: { id: string; op: string; label: string; danger?: boolean }) {
  return (
    <form action={moderateReviewAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <button className={op === "publish" ? "btn btn-green btn-sm" : "btn btn-light btn-sm"} style={danger ? { color: "var(--red)" } : undefined}>{label}</button>
    </form>
  );
}

export default async function ReviewsAdmin({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { supabase } = await requireAdmin();
  const t = (await searchParams).t ?? "pending";
  const tab = TABS[t] ? t : "pending";
  const { data } = await supabase.from("reviews").select("*, orders(order_number)").eq("status", tab).order("created_at", { ascending: false }).limit(200);
  const { data: all } = await supabase.from("reviews").select("rating");
  const avg = all?.length ? all.reduce((s, r) => s + r.rating, 0) / all.length : 0;

  return (
    <>
      <div className="row" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        <h1 className="display" style={{ fontSize: 38, margin: 0 }}>التقييمات</h1>
        <div className="hint">متوسط التقييم: <b style={{ color: "var(--ink)", fontSize: 18 }}>{avg ? avg.toFixed(1) : "—"}</b> من 5 · {all?.length ?? 0} تقييم</div>
      </div>
      <p className="hint" style={{ marginTop: 0 }}>كل تقييم يوصلك مخفي. ما يظهر للناس إلا إذا ضغطتِ «نشر». الاسم يظهر بس إذا العميل وافق، وتقدرين تخفينه.</p>
      <div className="chips" style={{ marginBottom: 16 }}>
        {Object.entries(TABS).map(([k, v]) => (
          <Link key={k} href={`/admin/reviews?t=${k}`} className={`chip${k === tab ? " active" : ""}`} style={{ textDecoration: "none" }}>{v}</Link>
        ))}
      </div>
      {(data ?? []).length === 0 && <div className="panel hint">ما فيه تقييمات هنا.</div>}
      <div className="reviews-grid">
        {(data ?? []).map((r) => (
          <article key={r.id} className="review-card">
            <div className="rv-stars">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</div>
            {r.comment ? <p>«{r.comment}»</p> : <p className="hint">بدون تعليق</p>}
            <footer>
              <span><b>{r.customer_name}</b> · يظهر للناس كـ «{r.show_name ? r.customer_name.split(" ")[0] : "زائر"}»</span>
            </footer>
            <div className="hint">{formatDate(r.created_at)}{r.orders?.order_number && <> · <Link href={`/admin/orders/${r.order_id}`}>طلب #{r.orders.order_number}</Link></>}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {r.status !== "published" && <Op id={r.id} op="publish" label="نشر للناس" />}
              {r.status === "published" && <Op id={r.id} op="hide" label="إخفاء" />}
              {r.show_name ? <Op id={r.id} op="hide_name" label="أظهره كزائر" /> : null}
              <Op id={r.id} op="delete" label="حذف" danger />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
