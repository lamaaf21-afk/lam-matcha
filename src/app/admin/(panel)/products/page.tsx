import Link from "next/link";
import { Price } from "@/components/Price";
import { requireAdmin } from "@/lib/admin";
import { parseGroups } from "@/lib/options";

export default async function ProductsAdmin({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { supabase } = await requireAdmin();
  const saved = (await searchParams).saved;
  const { data } = await supabase.from("products").select("*").order("sort").order("created_at");
  const products = data ?? [];
  return (
    <>
      <div className="row" style={{ marginBottom: 16 }}>
        <h1 className="display" style={{ fontSize: 38, margin: 0 }}>المنتجات</h1>
        <Link href="/admin/products/new" className="btn">+ منتج جديد</Link>
      </div>
      {saved && <div className="alert ok" style={{ marginBottom: 16 }}>تم الحفظ ✓ المنتج ظهر في الموقع بنفس التصميم.</div>}
      <div className="admin-products">
        {products.map((p) => (
          <Link key={p.id} href={`/admin/products/${p.id}`} className="admin-product panel">
            <div className="thumb">{p.image_url ? <img src={p.image_url} alt="" /> : <img src="/brand/mascot-thumbs.png" alt="" style={{ width: "60%" }} />}</div>
            <div>
              <b>{p.name}</b> {!p.active && <span className="pill s-cancelled">مخفي</span>} {p.badge && <span className="pill s-paid">{p.badge}</span>}
              <div className="hint">
                <Price halalas={p.price_halalas} />
                {parseGroups(p.options).length > 0 && ` · خيارات: ${parseGroups(p.options).map((g) => g.name).join("، ")}`}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
