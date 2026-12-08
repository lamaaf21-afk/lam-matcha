"use client";

export function PrintButton() {
  return (
    <button className="btn btn-sm" onClick={() => window.print()}>
      🖨️ طباعة الفاتورة
    </button>
  );
}
