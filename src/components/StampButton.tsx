"use client";

import { useState } from "react";

export function StampButton({
  orderId,
  initialStamps,
  alreadyAdded,
  eligible,
  images,
}: {
  orderId: string;
  initialStamps: number;
  alreadyAdded: boolean;
  eligible: boolean;
  images: string[];
}) {
  const [stamps, setStamps] = useState(initialStamps);
  const [added, setAdded] = useState(alreadyAdded);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [animKey, setAnimKey] = useState(0);

  const full = stamps >= 6;

  async function addStamp() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/loyalty/stamp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "صار خطأ");
      setStamps(data.stamps);
      setAdded(true);
      setAnimKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "صار خطأ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h2 className="display" style={{ fontSize: 26, margin: 0 }}>بطاقة الولاء</h2>
      <div key={animKey} className={`stamp-card${animKey ? " pop" : ""}`}>
        <img src={images[Math.min(6, Math.max(0, stamps))]} alt={`بطاقة الولاء — ${stamps} من ٦ أختام`} />
      </div>
      <p style={{ margin: 0, fontWeight: 700 }}>
        {full ? "🎉 كمّلت ٦ أختام! كوبك السابع مجاني في طلبك الجاي." : `معك ${stamps} من ٦ أختام`}
      </p>
      {!eligible ? (
        <p className="hint" style={{ margin: 0 }}>طلب الكوب المجاني ما يضاف عليه ختم — بطاقتك بدأت من جديد 💚</p>
      ) : added ? (
        <div className="alert ok">تمت إضافة الختم ✓</div>
      ) : full ? (
        <p className="hint" style={{ margin: 0 }}>استخدم كوبك المجاني أول عشان تبدأ بطاقة جديدة.</p>
      ) : (
        <button className="btn btn-green" onClick={addStamp} disabled={busy} style={{ justifySelf: "center" }}>
          {busy ? "لحظة…" : "أضف ختم ولاء"}
        </button>
      )}
      {error && <div className="alert" role="alert">{error}</div>}
      <p className="hint" style={{ margin: 0 }}>البطاقة محفوظة على هذا الجهاز والمتصفح.</p>
    </div>
  );
}
