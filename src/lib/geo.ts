/** المسافة بالكيلو بين نقطتين (Haversine) */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function insideZone(p: { lat?: number; lng?: number }, z: { lat: number; lng: number; radiusKm: number }) {
  if (typeof p.lat !== "number" || typeof p.lng !== "number") return false;
  return distanceKm(p as { lat: number; lng: number }, z) <= z.radiusKm;
}

/** رسوم التوصيل حسب أي دائرة يطيح فيها الدبوس (الأقرب أولاً) */
export function deliveryFeeFor(
  p: { lat?: number; lng?: number },
  z: { lat: number; lng: number; tiers: { radiusKm: number; fee: number }[] },
) {
  const fallback = z.tiers[0]?.fee ?? 0;
  if (typeof p.lat !== "number" || typeof p.lng !== "number") return fallback;
  const d = distanceKm(p as { lat: number; lng: number }, z);
  for (const t of z.tiers) if (d <= t.radiusKm) return t.fee;
  return z.tiers[z.tiers.length - 1]?.fee ?? fallback;
}

/** أقل وأعلى رسوم توصيل */
export function feeRange(z: { tiers: { fee: number }[] }) {
  const fees = z.tiers.map((t) => t.fee);
  return { min: Math.min(...fees), max: Math.max(...fees) };
}
