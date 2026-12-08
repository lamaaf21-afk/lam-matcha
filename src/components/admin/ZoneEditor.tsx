"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Circle, Map as LeafletMap, Marker } from "leaflet";
import { TIER_COLORS } from "../MapPicker";

type Tier = { radius: number; fee: string };

const TIER_INFO = [
  { label: "الدائرة القريبة", radiusName: "deliveryNearRadiusKm", feeName: "deliveryNearFee", dot: "🟢" },
  { label: "الدائرة الوسط", radiusName: "deliveryMidRadiusKm", feeName: "deliveryFee", dot: "🟡" },
  { label: "الدائرة البعيدة (حد التوصيل)", radiusName: "deliveryRadiusKm", feeName: "deliveryFarFee", dot: "🟠" },
] as const;

/**
 * تحديد نطاق التوصيل ورسومه بالخريطة: تحريك الخريطة يحرّك الوسط،
 * ولكل دائرة شريط لحجمها وخانة لرسومها.
 */
export function ZoneEditor({
  center,
  tiers: initial,
}: {
  center: string;
  tiers: { radiusKm: string; fee: string }[];
}) {
  const [c0lat, c0lng] = center.split(",").map(Number);
  const [pos, setPos] = useState({ lat: c0lat || 26.0844, lng: c0lng || 43.9935 });
  const [tiers, setTiers] = useState<Tier[]>(() => {
    const fallback = [4, 8, 12];
    let prev = 0;
    return initial.map((t, i) => {
      const r = Math.max(Number(t.radiusKm) || fallback[i], prev);
      prev = r;
      return { radius: r, fee: t.fee };
    });
  });
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const circles = useRef<Circle[]>([]);
  const handle = useRef<Marker | null>(null);

  useEffect(() => {
    let alive = true;
    import("leaflet").then((L) => {
      if (!alive || !box.current || map.current) return;
      const m = L.map(box.current).setView([pos.lat, pos.lng], 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(m);
      // الأكبر أول عشان الأصغر يطلع فوقه
      const made: Circle[] = [];
      for (let i = tiers.length - 1; i >= 0; i--) {
        made[i] = L.circle([pos.lat, pos.lng], {
          radius: tiers[i].radius * 1000,
          color: TIER_COLORS[i],
          weight: 3,
          fillOpacity: 0.08,
          interactive: false,
        }).addTo(m);
      }
      m.fitBounds(made[made.length - 1].getBounds(), { padding: [20, 20] });
      // الدوائر ثابتة. تتحرك بس لما تسحبين علامة الوسط
      const h = L.marker([pos.lat, pos.lng], {
        draggable: true,
        autoPan: true,
        icon: L.divIcon({ className: "zone-handle", html: "<span>✚</span>", iconSize: [44, 44], iconAnchor: [22, 22] }),
        title: "اسحبيني عشان تحركين الدوائر",
      }).addTo(m);
      h.on("drag", () => {
        const c = h.getLatLng();
        made.forEach((ci) => ci.setLatLng(c));
      });
      h.on("dragend", () => {
        const c = h.getLatLng();
        setPos({ lat: Number(c.lat.toFixed(5)), lng: Number(c.lng.toFixed(5)) });
      });
      handle.current = h;
      map.current = m;
      circles.current = made;
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeRadius(i: number, r: number) {
    setTiers((old) => {
      const next = old.map((t) => ({ ...t }));
      next[i].radius = r;
      // الدوائر لازم تكبر من الداخل للخارج
      for (let j = i + 1; j < next.length; j++) if (next[j].radius < r) next[j].radius = r;
      for (let j = i - 1; j >= 0; j--) if (next[j].radius > r) next[j].radius = r;
      next.forEach((t, j) => circles.current[j]?.setRadius(t.radius * 1000));
      const outer = circles.current[circles.current.length - 1];
      if (i === next.length - 1 && outer && map.current) {
        map.current.fitBounds(outer.getBounds(), { padding: [20, 20], animate: true });
      }
      return next;
    });
  }

  function changeFee(i: number, fee: string) {
    setTiers((old) => old.map((t, j) => (j === i ? { ...t, fee } : t)));
  }

  return (
    <div className="zone-editor">
      <p className="hint" style={{ margin: 0 }}>
        الخريطة تتحرك وتكبر عادي والدوائر ثابتة. تبين تنقلين الدوائر؟ اسحبي علامة ✚ اللي بالوسط. كل دائرة لها حجم ورسوم: العميل يدفع رسوم أصغر دائرة يطيح فيها الدبوس، وبرا الدائرة البرتقالية ما فيه توصيل.
      </p>
      <div className="map-wrap" style={{ height: 320 }}>
        <div ref={box} className="map-box" />
      </div>
      {tiers.map((t, i) => (
        <div key={i} className="zone-tier" style={{ borderInlineStartColor: TIER_COLORS[i] }}>
          <b>{TIER_INFO[i].dot} {TIER_INFO[i].label}</b>
          <label style={{ display: "grid", gap: 4 }}>
            <span>الحجم: {t.radius} كم من الوسط</span>
            <input type="range" min={0.5} max={40} step={0.5} value={t.radius} onChange={(e) => changeRadius(i, Number(e.target.value))} />
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span>الرسوم</span>
            <input name={TIER_INFO[i].feeName} type="number" min={0} max={200} step="0.5" value={t.fee} onChange={(e) => changeFee(i, e.target.value)} dir="ltr" style={{ maxWidth: 100 }} required />
            <span>ريال</span>
          </label>
          <input type="hidden" name={TIER_INFO[i].radiusName} value={t.radius} />
        </div>
      ))}
      <p className="hint" style={{ margin: 0 }}>🔒 هالدوائر تشوفينها انتِ بس. العميل يشوف حد التوصيل (الدائرة البعيدة) بدون الدوائر اللي داخلها، ويطلع له سعر مكانه لما يحط الدبوس.</p>
      <p className="hint" style={{ margin: 0 }}>تبين سعر واحد للكل؟ حطي نفس الرسوم في الثلاث.</p>
      <input type="hidden" name="deliveryCenter" value={`${pos.lat},${pos.lng}`} />
    </div>
  );
}
