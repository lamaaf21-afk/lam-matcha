"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "./CartContext";
import { MapPicker } from "./MapPicker";
import { deliveryFeeFor, feeRange, insideZone } from "@/lib/geo";
import { Price } from "./Price";

import { resolveSelection, type OptionGroup } from "@/lib/options";
import { applyPromo } from "@/lib/format";

type Addr = { district: string; street: string; unit: string; shortAddress: string; driverNote: string; mapLink: string; lat?: number; lng?: number };
const EMPTY_ADDR: Addr = { district: "", street: "", unit: "", shortAddress: "", driverNote: "", mapLink: "" };
const ADDR_KEY = "lam-address-v1";

type CatalogItem = { id: string; name: string; price: number; isDrink: boolean; options: OptionGroup[] };

declare global {
  interface Window {
    Moyasar?: { init: (config: Record<string, unknown>) => void };
  }
}

function loadMoyasar(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Moyasar) return resolve();
    if (!document.querySelector('link[data-moyasar]')) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "/vendor/moyasar/moyasar.css";
      css.dataset.moyasar = "1";
      document.head.appendChild(css);
    }
    const s = document.createElement("script");
    s.src = "/vendor/moyasar/moyasar.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("moyasar load failed"));
    document.body.appendChild(s);
  });
}

export function CheckoutForm({
  catalog,
  demo,
  paymentReady,
  testMode = false,
  publishableKey,
  storeOpen,
  closedLabel,
  promo,
  pickupEnabled,
  deliveryEnabled,
  zone,
}: {
  catalog: CatalogItem[];
  demo: boolean;
  paymentReady: boolean;
  testMode?: boolean;
  publishableKey: string;
  storeOpen: boolean;
  closedLabel: string;
  promo: number;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  zone: { name: string; lat: number; lng: number; circles: { lat: number; lng: number; radiusKm: number; fee: number }[] };
}) {
  const router = useRouter();
  const { lines, setQty } = useCart();
  const [stamps, setStamps] = useState(0);
  const [useFree, setUseFree] = useState(false);
  const [freeId, setFreeId] = useState<string>("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [payment, setPayment] = useState<{ orderId: string; total: number } | null>(null);
  // نوع الطلب: ما نختار شي مسبقاً إلا إذا فيه طريقة وحدة بس متاحة
  const onlyOne = pickupEnabled !== deliveryEnabled ? (pickupEnabled ? "pickup" : "delivery") : null;
  const [mode, setMode] = useState<"pickup" | "delivery" | null>(onlyOne);
  const [addr, setAddr] = useState<Addr>(EMPTY_ADDR);
  const formRef = useRef<HTMLDivElement>(null);

  // نعتمد أسعار الخادم دائماً، ونشيل أي منتج ما عاد متوفر
  const priced = useMemo(() => {
    const byId = new Map(catalog.map((c) => [c.id, c]));
    return lines.flatMap((l) => {
      const c = byId.get(l.id);
      if (!c) return [];
      const r = resolveSelection(c.options, l.options ?? {});
      return r.ok ? [{ ...l, name: c.name, price: applyPromo(c.price + r.extra, promo), isDrink: c.isDrink }] : [];
    });
  }, [lines, catalog, promo]);

  const drinks = priced.filter((l) => l.isDrink);
  const subtotal = priced.reduce((s, l) => s + l.price * l.qty, 0);
  const freeLine = useFree ? drinks.find((d) => d.key === freeId) ?? drinks[0] : undefined;
  const discount = freeLine ? freeLine.price : 0;
  const pinned = typeof addr.lat === "number";
  const fee = mode === "delivery" ? deliveryFeeFor(addr, zone) : 0;
  const outsideZone = pinned && !insideZone(addr, zone);
  const fees = feeRange(zone);
  const total = subtotal - discount + fee;

  // نتذكر آخر عنوان توصيل في جوال العميل نفسه
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(ADDR_KEY) || "null");
      if (saved && typeof saved === "object") setAddr({ ...EMPTY_ADDR, ...saved });
    } catch {}
  }, []);

  function setField(k: keyof Addr, v: string) {
    setAddr((a) => ({ ...a, [k]: v }));
  }


  useEffect(() => {
    if (demo) return;
    fetch("/api/loyalty", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setStamps(Number(d.stamps) || 0))
      .catch(() => {});
  }, [demo]);

  useEffect(() => {
    if (!payment) return;
    let cancelled = false;
    loadMoyasar()
      .then(() => {
        if (cancelled || !window.Moyasar) return;
        window.Moyasar.init({
          element: ".mysr-form",
          amount: payment.total,
          currency: "SAR",
          description: `Lam Matcha order ${payment.orderId.slice(0, 8)}`,
          publishable_api_key: publishableKey,
          callback_url: `${window.location.origin}/order/${payment.orderId}`,
          methods: ["applepay", "creditcard"],
          supported_networks: ["mada", "visa", "mastercard"],
          language: "ar",
          metadata: { order_id: payment.orderId },
          apple_pay: {
            country: "SA",
            label: "Lam Matcha",
            validate_merchant_url: "https://api.moyasar.com/v1/applepay/initiate",
          },
        });
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      })
      .catch(() => setError("ما قدرنا نحمّل بوابة الدفع، حدّث الصفحة."));
    return () => {
      cancelled = true;
    };
  }, [payment, publishableKey]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const fd = new FormData(e.currentTarget);
    if (!mode) {
      setError("اختر طريقة الاستلام: استلام من المنزل أو توصيل");
      document.getElementById("fulfillment")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (mode === "delivery" && (!pinned || outsideZone)) {
      setError(!pinned ? "حدد مكان الدبوس على الخريطة عند الباب" : `التوصيل داخل ${zone.name} بس. تقدر تختار استلام من المنزل.`);
      document.querySelector(".map-picker")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (mode === "delivery") {
      const { lat: _a, lng: _b, mapLink: _c, ...text } = addr;
      try { localStorage.setItem(ADDR_KEY, JSON.stringify(text)); } catch {}
    }
    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          phone: fd.get("phone"),
          notes: fd.get("notes"),
          items: priced.map((l) => ({ id: l.id, qty: l.qty, options: l.options })),
          freeCupKey: freeLine?.key ?? null,
          fulfillment: mode,
          address: mode === "delivery" ? addr : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "صار خطأ");
      if (data.requiresPayment) setPayment({ orderId: data.orderId, total: data.total });
      else router.push(`/order/${data.orderId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "صار خطأ");
    } finally {
      setBusy(false);
    }
  }

  if (priced.length === 0) {
    return (
      <div className="panel empty" style={{ marginTop: 24 }}>
        <img src="/brand/mascot-wave.png" alt="" />
        <p>سلتك فاضية.</p>
        <Link href="/#menu" className="btn">تصفح المنيو</Link>
      </div>
    );
  }

  return (
    <div className="checkout">
      <div className="panel">
        {!payment ? (
          <form onSubmit={submit} noValidate={false}>
            <h2 className="display" style={{ fontSize: 26, margin: "0 0 16px" }}>بياناتك</h2>
            <p className="hint" style={{ marginTop: -8 }}>تطلب كضيف — بدون تسجيل دخول.</p>
            <div className="field">
              <label htmlFor="name">الاسم</label>
              <input id="name" name="name" required minLength={2} maxLength={60} autoComplete="name" />
            </div>
            <div className="field">
              <label htmlFor="phone">رقم الجوال</label>
              <input id="phone" name="phone" required inputMode="tel" placeholder="05xxxxxxxx" pattern="^(\+?966|0)?5[0-9]{8}$" autoComplete="tel" dir="ltr" style={{ textAlign: "right" }} />
            </div>
            <fieldset className="fulfill" id="fulfillment">
              <legend>كيف تبي تستلم طلبك؟</legend>
              <div className="fulfill-options">
                {pickupEnabled && (
                  <button type="button" className={`fulfill-opt${mode === "pickup" ? " is-on" : ""}`} aria-pressed={mode === "pickup"} onClick={() => setMode("pickup")}>
                    <span className="ic" aria-hidden>🏠</span>
                    <b>استلام من المنزل</b>
                    <small>تجي تاخذه بنفسك<br />بدون رسوم</small>
                  </button>
                )}
                {deliveryEnabled && (
                  <button type="button" className={`fulfill-opt${mode === "delivery" ? " is-on" : ""}`} aria-pressed={mode === "delivery"} onClick={() => setMode("delivery")}>
                    <span className="ic" aria-hidden>🛵</span>
                    <b>توصيل</b>
                    <small>داخل {zone.name} بس<br />رسوم {fees.max > fees.min ? <>تبدأ من {fees.min / 100} - <Price halalas={fees.max} /></> : <Price halalas={fees.min} />}</small>
                  </button>
                )}
              </div>
              {mode === "pickup" && <p className="hint" style={{ margin: "8px 0 0" }}>موقع الاستلام يطلع لك بعد الدفع 📍</p>}
              {mode === "delivery" && (
                <div className="fulfill-address">
                  <MapPicker value={addr} onChange={(p) => setAddr((a) => ({ ...a, ...p }))} zone={zone} outside={outsideZone} />
                  {pinned && !outsideZone && fees.max > fees.min && (
                    <div className="alert ok" style={{ marginBottom: 8 }}>رسوم التوصيل لمكانك: <Price halalas={fee} /></div>
                  )}
                  <div className="field">
                    <label htmlFor="district">الحي *</label>
                    <input id="district" required minLength={2} maxLength={60} value={addr.district} onChange={(e) => setField("district", e.target.value)} placeholder="مثال: حي الخالدية" />
                  </div>
                  <div className="field">
                    <label htmlFor="street">الشارع أو وصف المكان *</label>
                    <input id="street" required minLength={3} maxLength={160} value={addr.street} onChange={(e) => setField("street", e.target.value)} placeholder="فيلا بيضاء جنب المسجد…" />
                  </div>
                  <div className="grid-2">
                    <div className="field">
                      <label htmlFor="unit">رقم البيت أو الشقة</label>
                      <input id="unit" maxLength={40} value={addr.unit} onChange={(e) => setField("unit", e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor="shortAddress">العنوان الوطني المختصر</label>
                      <input id="shortAddress" maxLength={12} dir="ltr" value={addr.shortAddress} onChange={(e) => setField("shortAddress", e.target.value.toUpperCase())} placeholder="RRRD2929" />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="driverNote">ملاحظة للمندوب</label>
                    <input id="driverNote" maxLength={160} value={addr.driverNote} onChange={(e) => setField("driverNote", e.target.value)} placeholder="مثال: اتصل لما توصل" />
                  </div>
                </div>
              )}
            </fieldset>

            <div className="field">
              <label htmlFor="notes">ملاحظات (اختياري)</label>
              <textarea id="notes" name="notes" maxLength={300} placeholder="مثلاً: بدون سيروب…" />
            </div>

            {stamps >= 6 && drinks.length > 0 && (
              <div className="free-cup" style={{ marginBottom: 16 }}>
                <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 800 }}>
                  <input type="checkbox" checked={useFree} onChange={(e) => setUseFree(e.target.checked)} />
                  🎉 عندك ٦ أختام! استخدم كوبك المجاني
                </label>
                {useFree && drinks.length > 1 && (
                  <select className="input" value={freeLine?.key} onChange={(e) => setFreeId(e.target.value)} aria-label="اختر المشروب المجاني">
                    {drinks.map((d) => <option key={d.key} value={d.key}>{d.name}{Object.values(d.options).length ? ` (${Object.values(d.options).join("، ")})` : ""}</option>)}
                  </select>
                )}
              </div>
            )}

            {mode && (
              <div className={`fulfill-summary ${mode}`}>
                {mode === "delivery" ? `🛵 طلبك: توصيل${addr.district ? ` إلى ${addr.district}` : ""}` : "🏠 طلبك: استلام من المنزل"}
              </div>
            )}
            {error && <div className="alert" role="alert" style={{ marginBottom: 16 }}>{error}</div>}
            {!storeOpen ? (
              <div className="alert">{closedLabel} — ما نستقبل طلبات الحين. ارجع لنا قريب 💚</div>
            ) : demo ? (
              <div className="alert">الموقع في وضع العرض. الطلبات تشتغل بعد ربط قاعدة البيانات وبوابة الدفع.</div>
            ) : testMode && total > 0 ? (
              <>
                <div className="alert" style={{ marginBottom: 10 }}>🧪 وضع التجربة (يظهر لك انتِ بس لأنك داخلة لوحة التحكم): الطلب يتأكد بدون دفع.</div>
                <button className="btn btn-block" disabled={busy}>
                  {busy ? "لحظة…" : <>🧪 أكّدي طلب تجريبي · <Price halalas={total} /></>}
                </button>
              </>
            ) : !paymentReady && total > 0 ? (
              <div className="alert">الدفع غير مفعّل بعد.</div>
            ) : (
              <button className="btn btn-block" disabled={busy}>
                {busy ? "لحظة…" : total === 0 ? "أكّد طلب الكوب المجاني" : <>متابعة للدفع · <Price halalas={total} /></>}
              </button>
            )}
            {storeOpen && !demo && <p className="pay-warning">* بعد الدفع لا يمكن تعديل الطلب أو استرجاع المبلغ</p>}
          </form>
        ) : (
          <div className="pay-methods" ref={formRef}>
            <h2 className="display" style={{ fontSize: 26, margin: 0 }}>الدفع</h2>
            <p className="hint" style={{ margin: 0 }}>
              ادفع بـ Apple Pay بلمسة، أو بالبطاقة (مدى، فيزا، ماستركارد). طلبك ما يتأكد إلا بعد نجاح الدفع.
            </p>
            <p className="pay-warning" style={{ marginTop: 0 }}>* بعد الدفع لا يمكن تعديل الطلب أو استرجاع المبلغ</p>
            <div className="mysr-form" />
            <div className="pay-note">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
              الدفع مشفّر ويتم عبر بوابة ميسّر المرخّصة — ما نحفظ بيانات بطاقتك.
            </div>
            {error && <div className="alert" role="alert">{error}</div>}
          </div>
        )}
      </div>

      <aside className="panel receipt">
        <h2 className="display" style={{ fontSize: 26, margin: "0 0 12px" }}>ملخص الطلب</h2>
        <table>
          <tbody>
            {priced.map((l) => (
              <tr key={l.key}>
                <td>
                  {l.name}
                  {Object.values(l.options).length > 0 && <div className="hint">{Object.values(l.options).join("، ")}</div>}
                  {!payment && (
                    <div>
                      <button type="button" className="link-btn" onClick={() => setQty(l.key, l.qty - 1)}>
                        {l.qty > 1 ? "إنقاص واحد" : "إزالة"}
                      </button>
                    </div>
                  )}
                </td>
                <td className="num">× {l.qty}</td>
                <td className="num"><Price halalas={l.price * l.qty} /></td>
              </tr>
            ))}
            {fee > 0 && (
              <tr>
                <td>رسوم التوصيل</td>
                <td />
                <td className="num"><Price halalas={fee} /></td>
              </tr>
            )}
            {discount > 0 && (
              <tr>
                <td>كوب مجاني ({freeLine?.name})</td>
                <td />
                <td className="num">− <Price halalas={discount} /></td>
              </tr>
            )}
          </tbody>
        </table>
        {promo > 0 && <div className="alert ok" style={{ marginTop: 12 }}>تم تطبيق خصم {promo}% على الأسعار 🎉</div>}
        <div className="row total" style={{ marginTop: 14 }}>
          <span>الإجمالي</span>
          <Price halalas={total} />
        </div>
      </aside>
    </div>
  );
}
