"use client";

import { useState } from "react";

export function ReviewForm({ orderId, done }: { orderId: string; done: boolean }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [showName, setShowName] = useState(false);
  const [sent, setSent] = useState(done);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (sent) return <div className="alert ok">شكراً على تقييمك 💚 وصل لنا.</div>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return setError("اختر عدد النجوم");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, rating, comment, showName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "صار خطأ");
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "صار خطأ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 12, textAlign: "start" }}>
      <h2 className="display" style={{ fontSize: 24, margin: 0 }}>وش رأيك بطلبك؟</h2>
      <div className="stars" role="radiogroup" aria-label="التقييم" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} من 5`}
            className={(hover || rating) >= n ? "on" : ""}
            onMouseEnter={() => setHover(n)}
            onClick={() => setRating(n)}
          >
            ★
          </button>
        ))}
      </div>
      <textarea className="input" maxLength={500} placeholder="اكتب رأيك (اختياري)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <label className="hint" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} />
        أوافق يظهر اسمي إذا انعرض التقييم في الموقع (بدونها يظهر «زائر»)
      </label>
      {error && <div className="alert" role="alert">{error}</div>}
      <button className="btn" disabled={busy}>{busy ? "لحظة…" : "أرسل التقييم"}</button>
    </form>
  );
}
