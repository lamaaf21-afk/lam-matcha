"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useCart } from "./CartContext";
import { Price } from "./Price";

export function CartDrawer() {
  const { lines, open, setOpen, setQty, subtotal } = useCart();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open) return null;
  return (
    <>
      <div className="drawer-backdrop" onClick={() => setOpen(false)} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="السلة">
        <header>
          <h2 className="display">سلتك</h2>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label="إغلاق">×</button>
        </header>
        <div className="drawer-body">
          {lines.length === 0 ? (
            <div className="empty">
              <img src="/brand/mascot-wave.png" alt="" />
              السلة فاضية… جرّب كوب ماتشا؟
            </div>
          ) : (
            lines.map((l) => (
              <div key={l.key} className="line-item">
                <div>
                  <strong>{l.name}</strong>
                  {Object.values(l.options).length > 0 && <div className="hint">{Object.values(l.options).join("، ")}</div>}
                  <div className="hint"><Price halalas={l.price} /></div>
                </div>
                <div className="qty" style={{ minWidth: 110 }}>
                  <button onClick={() => setQty(l.key, l.qty + 1)} aria-label="زيادة">+</button>
                  <output>{l.qty}</output>
                  <button onClick={() => setQty(l.key, l.qty - 1)} aria-label="إنقاص">−</button>
                </div>
              </div>
            ))
          )}
        </div>
        {lines.length > 0 && (
          <footer>
            <div className="row total">
              <span>المجموع</span>
              <Price halalas={subtotal} />
            </div>
            <Link href="/checkout" className="btn btn-block" onClick={() => setOpen(false)}>
              إتمام الطلب
            </Link>
          </footer>
        )}
      </aside>
    </>
  );
}
