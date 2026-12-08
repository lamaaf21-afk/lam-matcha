/** شكل الختم المسنّن — نفس شكل دوائر بطاقة الولاء */
export function Burst({ className, points = 28 }: { className?: string; points?: number }) {
  const r1 = 50, r2 = 45.5;
  const d = Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 === 0 ? r1 : r2;
    const a = (Math.PI * i) / points;
    return `${(50 + r * Math.sin(a)).toFixed(2)},${(50 - r * Math.cos(a)).toFixed(2)}`;
  }).join(" ");
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <polygon points={d} fill="currentColor" />
    </svg>
  );
}
