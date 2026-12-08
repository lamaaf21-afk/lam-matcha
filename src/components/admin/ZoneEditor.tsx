"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Circle, Map as LeafletMap } from "leaflet";

/** تحديد نطاق التوصيل بالخريطة: تحريك الخريطة يحرّك الوسط، والشريط يكبّر الدائرة */
export function ZoneEditor({ center, radiusKm }: { center: string; radiusKm: string }) {
  const [c0lat, c0lng] = center.split(",").map(Number);
  const [pos, setPos] = useState({ lat: c0lat || 26.0844, lng: c0lng || 43.9935 });
  const [radius, setRadius] = useState(Number(radiusKm) || 12);
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const circle = useRef<Circle | null>(null);

  useEffect(() => {
    let alive = true;
    import("leaflet").then((L) => {
      if (!alive || !box.current || map.current) return;
      const m = L.map(box.current).setView([pos.lat, pos.lng], 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(m);
      const ci = L.circle([pos.lat, pos.lng], { radius: radius * 1000, color: "#6f9a2f", weight: 3, fillOpacity: 0.12, interactive: false }).addTo(m);
      m.fitBounds(ci.getBounds(), { padding: [20, 20] });
      m.on("move", () => {
        const c = m.getCenter();
        ci.setLatLng(c);
      });
      m.on("moveend", () => {
        const c = m.getCenter();
        setPos({ lat: Number(c.lat.toFixed(5)), lng: Number(c.lng.toFixed(5)) });
      });
      map.current = m;
      circle.current = ci;
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeRadius(r: number) {
    setRadius(r);
    if (circle.current && map.current) {
      circle.current.setRadius(r * 1000);
      map.current.fitBounds(circle.current.getBounds(), { padding: [20, 20], animate: true });
    }
  }

  return (
    <div className="zone-editor">
      <p className="hint" style={{ margin: 0 }}>حرّكي الخريطة عشان تحركين وسط الدائرة، وكبّري أو صغّري الدائرة من الشريط تحت.</p>
      <div className="map-wrap" style={{ height: 320 }}>
        <div ref={box} className="map-box" />
        <span className="map-pin" aria-hidden style={{ fontSize: 26, transform: "translate(-50%, -50%)" }}>✚</span>
      </div>
      <label style={{ display: "grid", gap: 6, fontWeight: 800 }}>
        حجم النطاق: {radius} كم
        <input type="range" min={1} max={40} step={0.5} value={radius} onChange={(e) => changeRadius(Number(e.target.value))} />
      </label>
      <input type="hidden" name="deliveryCenter" value={`${pos.lat},${pos.lng}`} />
      <input type="hidden" name="deliveryRadiusKm" value={radius} />
    </div>
  );
}
