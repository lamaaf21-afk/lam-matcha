"use client";

import { useState } from "react";

/** زر "وصلت" للعميل: يبلّغ المحل إنه وصل عشان يطلعون له الطلب */
export function ArrivedButton({ orderId, alreadyArrived }: { orderId: string; alreadyArrived: boolean }) {
  const [done, setDone] = useState(alreadyArrived);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function arrive() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/orders/arrived", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok || res.status === 409) setDone(true);
      else throw new Error(data.error || "صار خطأ");
    } catch (e) {
      setError(e instanceof Error ? e.message : "صار خطأ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel arrived-card">
      {done ? (
        <div className="alert ok">بلّغناهم إنك وصلت 💚 استلم طلبك من الباب</div>
      ) : (
        <>
          <p style={{ margin: 0, fontWeight: 700 }}>وصلت للموقع؟ اضغط الزر عشان نعرف ونطلّع لك طلبك</p>
          <button type="button" className="btn btn-green btn-block" onClick={arrive} disabled={busy}>
            {busy ? "لحظة…" : "🚗 وصلت"}
          </button>
          {error && <div className="alert" role="alert">{error}</div>}
        </>
      )}
    </section>
  );
}
