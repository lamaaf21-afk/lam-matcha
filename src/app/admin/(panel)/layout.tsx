import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { logoutAction } from "../actions";

export const metadata: Metadata = { title: "لوحة التحكم", robots: { index: false, follow: false }, manifest: "/admin.webmanifest", appleWebApp: { capable: true, title: "لام ماتشا", statusBarStyle: "default" }, icons: { apple: "/brand/app-192.png" } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireAdmin();
  const [{ count }, { count: pendingReviews }] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("read", false),
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  return (
    <div className="admin">
      <aside className="admin-nav">
        <Link href="/admin" className="admin-brand"><img src="/brand/logo-wide-v2.png" alt="LAM MATCHA" /></Link>
        <nav>
          <Link href="/admin">الرئيسية {count ? <span className="cart-count">{count}</span> : null}</Link>
          <Link href="/admin/orders">الطلبات</Link>
          <Link href="/admin/sales">المبيعات والتحليلات</Link>
          <Link href="/admin/finance">الموازنة المالية</Link>
          <Link href="/admin/reviews">التقييمات {pendingReviews ? <span className="cart-count">{pendingReviews}</span> : null}</Link>
          <Link href="/admin/products">المنتجات</Link>
          <Link href="/admin/settings">الواجهة والنصوص</Link>
          <Link href="/admin/loyalty">بطاقات الولاء</Link>
          <Link href="/" target="_blank">عرض الموقع ↗</Link>
        </nav>
        <form action={logoutAction} style={{ marginTop: "auto" }}>
          <div className="hint" style={{ marginBottom: 8, wordBreak: "break-all" }}>{user.email}</div>
          <button className="btn btn-light btn-sm btn-block">تسجيل خروج</button>
        </form>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
