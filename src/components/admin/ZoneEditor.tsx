"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Circle, Map as LeafletMap, Marker } from "leaflet";

type C = { id: number; lat: number; lng: number; radius: number; fee: string };

const COLORS = ["#6f9a2f", "#d9b304", "#d96a04", "#2f6f9a", "#9a2f6f", "#2f9a8a", "#7a4fd1", "#c0392b"];
const MAX = 8;
const colorOf = (id: number) => COLORS[id % COLORS.length];

/**
 * دوائر التوصيل: كل دائرة لها علامة تنسحب لحالها، وحجم ورسوم خاصة فيها.
 * الخريطة نفسها تتحرك براحتها والدوائر ثابتة.
 */
export function ZoneEditor({ circles: initial }: { circles: { lat: number; lng: number; radiusKm: number; fee: number }[] }) {
  const nextId = useRef(initial.length);
  const [list, setList] = useState<C[]>(() =>
    initial.map((c, i) => ({ id: i, lat: c.lat, lng: c.lng, radius: c.radiusKm, fee: String(c.fee / 100) })),
  );
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const layers = useRef(new Map<number, { circle: Circle; handle: Marker }>());

  function addLayer(c: C, col: string, n: number) {
    const L = leaflet.current, m = map.current;
    if (!L || !m) return;
    const circle = L.circle([c.lat, c.lng], { radius: c.radius * 1000, color: col, weight: 3, fillOpacity: 0.1, interactive: false }).addTo(m);
    const handle = L.marker([c.lat, c.lng], {
      draggable: true,
      autoPan: true,
      icon: L.divIcon({ className: "zone-handle", html: `<span style="border-color:${col};color:${col}">${n}</span>`, iconSize: [40, 40], iconAnchor: [20, 20] }),
    }).addTo(m);
    handle.on("drag", () => circle.setLatLng(handle.getLatLng()));
    handle.on("dragend", () => {
      const p = handle.getLatLng();
      setList((old) => old.map((x) => (x.id === c.id ? { ...x, lat: Number(p.lat.toFixed(5)), lng: Number(p.lng.toFixed(5)) } : x)));
    });
    layers.current.set(c.id, { circle, handle });
  }

  useEffect(() => {
    let alive = true;
    import("leaflet").then((L) => {
      if (!alive || !box.current || map.current) return;
      leaflet.current = L;
      const first = list[0] ?? { lat: 26.0844, lng: 43.9935 };
      const m = L.map(box.current).setView([first.lat, first.lng], 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(m);
      map.current = m;
      list.forEach((c) => addLayer(c, colorOf(c.id), c.id + 1));
      const all = [...layers.current.values()].map((l) => l.circle.getBounds());
      if (all.length) m.fitBounds(all.reduce((a, b) => a.extend(b)), { padding: [20, 20] });
    });
    const current = layers.current;
    return () => {
      alive = false;
      current.clear();
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** العلامات فوق بعض؟ نرفع علامة الدائرة اللي تختارينها فوق الباقي */
  function focus(id: number) {
    layers.current.forEach((l, k) => l.handle.setZIndexOffset(k === id ? 1000 : 0));
  }

  function setRadius(id: number, r: number) {
    setList((old) => old.map((x) => (x.id === id ? { ...x, radius: r } : x)));
    layers.current.get(id)?.circle.setRadius(r * 1000);
  }

  function setFee(id: number, fee: string) {
    setList((old) => old.map((x) => (x.id === id ? { ...x, fee } : x)));
  }

  function add() {
    if (list.length >= MAX || !map.current) return;
    const c0 = map.current.getCenter();
    const c: C = { id: nextId.current++, lat: Number(c0.lat.toFixed(5)), lng: Number(c0.lng.toFixed(5)), radius: 2, fee: "15" };
    addLayer(c, colorOf(c.id), c.id + 1);
    setList((old) => [...old, c]);
  }

  function remove(id: number) {
    if (list.length <= 1) return;
    const l = layers.current.get(id);
    l?.circle.remove();
    l?.handle.remove();
    layers.current.delete(id);
    setList((old) => old.filter((x) => x.id !== id));
  }

  return (
    <div className="zone-editor">
      <p className="hint" style={{ margin: 0 }}>
        كل دائرة لها علامة برقمها ولونها: اسحبيها عشان تنقلين الدائرة لحالها. الخريطة نفسها تتحرك وتكبر عادي والدوائر ثابتة.
        لو الدبوس طاح في أكثر من دائرة، ينحسب سعر الدائرة الأصغر. وبرا كل الدوائر ما فيه توصيل.
      </p>
      <div className="map-wrap" style={{ height: 360 }}>
        <div ref={box} className="map-box" />
      </div>
      {list.map((c, i) => (
        <div key={c.id} className="zone-tier" onPointerDown={() => focus(c.id)} onFocus={() => focus(c.id)} style={{ borderInlineStartColor: colorOf(c.id) }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <b style={{ color: colorOf(c.id) }}>● دائرة {c.id + 1}</b>
            <small className="hint" style={{ margin: 0 }}>اضغطي هنا عشان علامتها تطلع فوق</small>
            {list.length > 1 && (
              <button type="button" className="btn ghost" style={{ padding: "4px 10px" }} onClick={() => remove(c.id)}>
                حذف
              </button>
            )}
          </div>
          <label style={{ display: "grid", gap: 4 }}>
            <span>الحجم: {c.radius} كم</span>
            <input type="range" min={0.5} max={30} step={0.5} value={c.radius} onChange={(e) => setRadius(c.id, Number(e.target.value))} />
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span>الرسوم</span>
            <input type="number" min={0} max={200} step="0.5" value={c.fee} onChange={(e) => setFee(c.id, e.target.value)} dir="ltr" style={{ maxWidth: 100 }} required />
            <span>ريال</span>
          </label>
        </div>
      ))}
      {list.length < MAX && (
        <button type="button" className="btn ghost" onClick={add}>
          + أضيفي دائرة (تطلع في وسط الخريطة)
        </button>
      )}
      <p className="hint" style={{ margin: 0 }}>🔒 الألوان والأسعار تشوفينها انتِ بس. العميل يشوف الدوائر كلها بلون أخضر واحد كحدود التوصيل، ويطلع له سعر مكانه لما يحط الدبوس.</p>
      {list.map((c) => (
        <input key={c.id} type="hidden" name="deliveryCircles" value={`${c.lat},${c.lng},${c.radius},${c.fee}`} />
      ))}
    </div>
  );
}
