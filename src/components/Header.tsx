"use client";

import Link from "next/link";
import { useCart } from "./CartContext";

export function Header({ open, label }: { open: boolean; label: string }) {
  const { count, setOpen } = useCart();
  return (
    <header className="site-header container">
      <nav className="nav" aria-label="القائمة الرئيسية">
        <Link href="/" className="nav-logo" aria-label="لام ماتشا — الرئيسية">
          <img src="/brand/logo-wide-v2.png" alt="LAM MATCHA" width={150} height={46} />
        </Link>
        <span className={`status-pill ${open ? "is-open" : "is-closed"}`} role="status">
          <i aria-hidden="true" />
          {label}
        </span>
        <ul className="nav-links">
          <li><Link href="/#menu">المنيو</Link></li>
          <li><Link href="/#loyalty">بطاقة الولاء</Link></li>
          <li><Link href="/#story">قصتنا</Link></li>
        </ul>
        <button className="cart-btn" onClick={() => setOpen(true)} aria-label={`السلة، ${count} منتج`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M6 7h12l-1 13H7L6 7Z" strokeLinejoin="round" />
            <path d="M9 7a3 3 0 0 1 6 0" />
          </svg>
          السلة
          <span className="cart-count">{count}</span>
        </button>
      </nav>
    </header>
  );
}
