"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";

/** ألوان دوائر الرسوم: قريب، وسط، بعيد */
export const TIER_COLORS = ["#6f9a2f", "#d9b304", "#d96a04"];

/** خريطة يحرّكها العميل والدبوس ثابت في النص — مكان الدبوس هو موقع التوصيل */
export function MapPicker({
  value,
  onChange,
  zone,
  outside,
}: {
  value: { lat?: number; lng?: number };
  onChange: (pos: { lat: number; lng: number }) => void;
  zone: { name: string; lat: number; lng: number; radiusKm: number; tiers: { radiusKm: number; fee: number }[] };
  outside: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState(false);

  useEffect(() => {
    let alive = true;
    import("leaflet").then((L) => {
      if (!alive || !box.current || map.current) return;
      const start: [number, number] = typeof value.lat === "number" && typeof value.lng === "number" ? [value.lat, value.lng] : [zone.lat, zone.lng];
      const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView(start, typeof value.lat === "number" ? 16 : 12);
      // حدود منطقة التوصيل
      // من الأكبر للأصغر عشان الصغيرة تكون فوق
      [...zone.tiers].reverse().forEach((t, i, arr) => {
        const color = TIER_COLORS[arr.length - 1 - i] ?? "#6f9a2f";
        L.circle([zone.lat, zone.lng], { radius: t.radiusKm * 1000, color, weight: 2, fillOpacity: 0.06, interactive: false }).addTo(m);
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(m);
      const emit = () => {
        const c = m.getCenter();
        onChangeRef.current({ lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)) });
      };
      // نسجّل المكان بس لما العميل نفسه يحرّك الخريطة أو يقرّب
      m.on("dragend zoomend", emit);
      map.current = m;
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function locate() {
    if (!navigator.geolocation) return setLocErr(true);
    setLocating(true);
    setLocErr(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        map.current?.setView([pos.coords.latitude, pos.coords.longitude], 17);
        onChangeRef.current({ lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) });
      },
      () => {
        setLocating(false);
        setLocErr(true);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const picked = typeof value.lat === "number";
  return (
    <div className="map-picker">
      <p className="hint" style={{ margin: 0 }}>حدد مكان الدبوس عند الباب بالضبط</p>
      <div className="map-wrap">
        <div ref={box} className="map-box" />
        <span className="map-pin" aria-hidden>📍</span>
        <button type="button" className="map-locate" onClick={locate} disabled={locating}>
          {locating ? "…" : "◎ موقعي"}
        </button>
      </div>
      {locErr && <p className="hint" style={{ margin: 0, color: "#8a1c1c" }}>ما قدرنا نحدد موقعك. حرّك الخريطة بنفسك أو الصق رابط الموقع تحت.</p>}
      {picked && outside && <div className="alert" role="alert">هذا المكان برا نطاق التوصيل. التوصيل داخل {zone.name} بس (داخل الدوائر)، وتقدر تختار استلام من المنزل.</div>}
      {picked && !outside && <p className="hint" style={{ margin: 0, color: "var(--matcha)", fontWeight: 700 }}>✓ تم تحديد مكان التوصيل</p>}
    </div>
  );
}
