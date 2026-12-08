/** رمز الريال السعودي الجديد (U+20C1) — يُعرض بخط saudi_riyal المضمّن */
export const RIYAL = "⃁";

export function formatSAR(halalas: number): string {
  const sar = halalas / 100;
  const num = Number.isInteger(sar) ? sar.toString() : sar.toFixed(2);
  return `${num} ${RIYAL}`;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Riyadh",
  }).format(new Date(iso));
}

/** السعر بعد الخصم بالهللة (مقرّب لأقرب هللة) */
export function applyPromo(halalas: number, percent: number): number {
  if (!percent) return halalas;
  return Math.round((halalas * (100 - percent)) / 100);
}
