import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "دخول المشرف", robots: { index: false, follow: false }, manifest: "/admin.webmanifest", appleWebApp: { capable: true, title: "لام ماتشا", statusBarStyle: "default" }, icons: { apple: "/brand/app-192.png" } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ setup?: string; denied?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="admin-login">
      <div className="panel" style={{ width: "min(420px, 100%)" }}>
        <img src="/brand/logo.png" alt="LAM MATCHA" style={{ width: 120, margin: "0 auto 12px" }} />
        <h1 className="display" style={{ textAlign: "center", fontSize: 32, margin: "0 0 16px" }}>لوحة التحكم</h1>
        {sp.setup && <div className="alert" style={{ marginBottom: 12 }}>لوحة التحكم تشتغل بعد ربط Supabase (راجع ملف README).</div>}
        {sp.denied && <div className="alert" style={{ marginBottom: 12 }}>هذا الحساب ما عنده صلاحية مشرف.</div>}
        <LoginForm />
      </div>
    </main>
  );
}
