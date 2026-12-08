"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";

const DEFAULT_CENTER: [number, number] = [24.7136, 46.6753]; // الرياض

/** خريطة يحرّكها العميل والدبوس ثابت في النص — مكان الدبوس هو موقع التوصيل */
export function MapPicker({
  value,
  onChange,
}: {
  value: { lat?: number; lng?: number };
  onChange: (pos: { lat: number; lng: number }) => void;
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
      const start: [number, number] = typeof value.lat === "number" && typeof value.lng === "number" ? [value.lat, value.lng] : DEFAULT_CENTER;
      const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView(start, typeof value.lat === "number" ? 16 : 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(m);
      m.on("moveend", () => {
        const c = m.getCenter();
        onChangeRef.current({ lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)) });
      });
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
      <p className="hint" style={{ margin: 0 }}>حرّك الخريطة لين يصير الدبوس على مكان التوصيل بالضبط (لك أو لغيرك)</p>
      <div className="map-wrap">
        <div ref={box} className="map-box" />
        <span className="map-pin" aria-hidden>📍</span>
        <button type="button" className="map-locate" onClick={locate} disabled={locating}>
          {locating ? "…" : "◎ موقعي"}
        </button>
      </div>
      {locErr && <p className="hint" style={{ margin: 0, color: "#8a1c1c" }}>ما قدرنا نحدد موقعك. حرّك الخريطة بنفسك أو الصق رابط الموقع تحت.</p>}
      {picked && <p className="hint" style={{ margin: 0, color: "var(--matcha)", fontWeight: 700 }}>✓ تم تحديد مكان التوصيل على الخريطة</p>}
    </div>
  );
}
