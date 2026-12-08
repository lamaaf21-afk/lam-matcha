/** المسافة بالكيلو بين نقطتين (Haversine) */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

type Circle = { lat: number; lng: number; radiusKm: number; fee: number };

/** الدوائر اللي فيها النقطة، من الأصغر للأكبر */
function circlesAt(p: { lat?: number; lng?: number }, z: { circles: Circle[] }) {
  if (typeof p.lat !== "number" || typeof p.lng !== "number") return [];
  const pt = { lat: p.lat, lng: p.lng };
  return z.circles.filter((c) => distanceKm(pt, c) <= c.radiusKm).sort((a, b) => a.radiusKm - b.radiusKm);
}

/** هل الدبوس داخل أي دائرة توصيل؟ */
export function insideZone(p: { lat?: number; lng?: number }, z: { circles: Circle[] }) {
  return circlesAt(p, z).length > 0;
}

/** رسوم التوصيل = رسوم أصغر دائرة فيها الدبوس (لو الدوائر متداخلة) */
export function deliveryFeeFor(p: { lat?: number; lng?: number }, z: { circles: Circle[] }) {
  const hit = circlesAt(p, z)[0];
  if (hit) return hit.fee;
  return Math.min(...z.circles.map((c) => c.fee));
}

/** أقل وأعلى رسوم توصيل */
export function feeRange(z: { circles: { fee: number }[] }) {
  const fees = z.circles.map((c) => c.fee);
  return { min: Math.min(...fees), max: Math.max(...fees) };
}
