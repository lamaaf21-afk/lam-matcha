"use client";

import { useActionState } from "react";
import { saveSettingsAction } from "@/app/admin/actions";
import type { SiteSettings } from "@/lib/settings";

function Field({ label, name, value, area, hint, dir }: { label: string; name: string; value: string; area?: boolean; hint?: string; dir?: string }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {area ? <textarea id={name} name={name} defaultValue={value} maxLength={600} dir={dir} /> : <input id={name} name={name} defaultValue={value} maxLength={600} dir={dir} />}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function SettingsForm({ settings: s, stampPreviews, pickup }: { settings: SiteSettings; stampPreviews: string[]; pickup: { mapUrl: string; note: string; ready: boolean } }) {
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  return (
    <form action={action} className="settings-form">
      <section className="panel">
        <h2 className="display">حالة المتجر</h2>
        <div className="grid-2">
          <Field label="النص وقت الفتح" name="openLabel" value={s.openLabel} />
          <Field label="النص وقت الإغلاق" name="closedLabel" value={s.closedLabel} />
        </div>
        <p className="hint">الفتح والإغلاق نفسه بزر واحد في الصفحة الرئيسية للوحة التحكم.</p>
      </section>

      <section className="panel promo-admin">
        <h2 className="display">الخصومات</h2>
        <p className="hint">مخفي عن الناس لين تفعّله. لما تفعّله: يظهر شريط وبنر خصم بتصميم خاص، والأسعار تنزل تلقائياً في المنيو والدفع.</p>
        <label style={{ fontWeight: 800, display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
          <input type="checkbox" name="promoActive" defaultChecked={s.promoActive} /> تفعيل الخصم الآن
        </label>
        <div className="grid-3">
          <div className="field"><label>نسبة الخصم %</label><input name="promoPercent" type="number" min={1} max={90} defaultValue={s.promoPercent} dir="ltr" /></div>
          <Field label="عنوان العرض" name="promoTitle" value={s.promoTitle} />
          <div className="field"><label>ينتهي في (اختياري)</label><input name="promoEndsAt" type="date" defaultValue={s.promoEndsAt} dir="ltr" /><span className="hint">بعد هالتاريخ يختفي الخصم تلقائياً</span></div>
        </div>
        <Field label="وصف العرض" name="promoText" value={s.promoText} />
      </section>

      <section className="panel">
        <h2 className="display">الاستلام والتوصيل</h2>
        <input type="hidden" name="fulfillmentSection" value="1" />
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginBottom: 12 }}>
          <label style={{ fontWeight: 800, display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" name="pickupEnabled" defaultChecked={s.pickupEnabled} /> 🏠 استلام من المنزل
          </label>
          <label style={{ fontWeight: 800, display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" name="deliveryEnabled" defaultChecked={s.deliveryEnabled} /> 🛵 توصيل
          </label>
        </div>
        <div className="field" style={{ maxWidth: 220 }}>
          <label htmlFor="deliveryFee">رسوم التوصيل (ريال)</label>
          <input id="deliveryFee" name="deliveryFee" type="number" min={0} max={200} step="0.5" defaultValue={s.deliveryFee} dir="ltr" />
        </div>
        <h3 style={{ margin: "16px 0 4px" }}>نطاق التوصيل</h3>
        <p className="hint" style={{ marginTop: 0 }}>العميل يشوف دائرة النطاق على الخريطة، وما يقدر يطلب توصيل لمكان براها.</p>
        <div className="grid-3">
          <Field label="اسم المنطقة" name="deliveryAreaName" value={s.deliveryAreaName} />
          <Field label="مركز النطاق (خط العرض,خط الطول)" name="deliveryCenter" value={s.deliveryCenter} dir="ltr" hint="الافتراضي: وسط عنيزة" />
          <div className="field"><label htmlFor="deliveryRadiusKm">نصف القطر (كم)</label><input id="deliveryRadiusKm" name="deliveryRadiusKm" type="number" min={1} max={100} step="0.5" defaultValue={s.deliveryRadiusKm} dir="ltr" /></div>
        </div>
        <h3 style={{ margin: "16px 0 4px" }}>موقع البيت للاستلام 🔒</h3>
        <p className="hint" style={{ marginTop: 0 }}>ما يظهر لأحد في الموقع. يظهر بس للعميل اللي دفع واختار استلام، في صفحة طلبه.</p>
        {!pickup.ready && <div className="alert" style={{ marginBottom: 12 }}>شغّلي ملف SQL التوصيل (004) في Supabase أول عشان ينحفظ الموقع.</div>}
        <Field label="رابط موقع البيت من خرائط قوقل" name="pickupMapUrl" value={pickup.mapUrl} dir="ltr" hint="خرائط قوقل > اضغطي مطولاً على بيتك > مشاركة > نسخ الرابط" />
        <Field label="وصف للعميل" name="pickupNote" value={pickup.note} hint="مثال: الباب الأسود عند الدرج" />
      </section>

      <section className="panel">
        <h2 className="display">صفحة الطلب (بعد الدفع)</h2>
        <p className="hint">الزبون يشوف شريط تقدّم طلبه، ويتحدث لحاله لما تغيّرين الحالة من صفحة الطلبات: قيد التحضير ثم جاهز.</p>
        <div className="grid-2">
          <Field label="وقت التحضير المتوقع" name="prepTime" value={s.prepTime} hint="مثال: 10-15 دقيقة. وقت الزحمة غيّريه لـ 20-25 دقيقة" />
          <Field label="ملاحظة تحت الوقت" name="prepNote" value={s.prepNote} hint="اتركيها فاضية لإخفائها" />
        </div>
      </section>

      <section className="panel">
        <h2 className="display">الشريط العلوي والواجهة الرئيسية</h2>
        <Field label="شريط الإعلان (فوق الموقع)" name="announcement" value={s.announcement} hint="اتركه فاضي لإخفائه" />
        <div className="grid-2">
          <Field label="النص الصغير فوق العنوان" name="heroEyebrow" value={s.heroEyebrow} />
          <Field label="العبارة" name="slogan" value={s.slogan} />
        </div>
        <Field label="العنوان الكبير" name="heroTitle" value={s.heroTitle} area hint="السطر الثاني يظهر بلون مختلف" />
        <Field label="الوصف" name="heroSubtitle" value={s.heroSubtitle} area />
        <Field label="نص الزر" name="heroCta" value={s.heroCta} />
        <div className="field">
          <label>صورة الواجهة (اختياري — بدالها تظهر الشخصية)</label>
          <input type="file" name="heroImageFile" accept="image/jpeg,image/png,image/webp" />
          {s.heroImage && <label className="hint"><input type="checkbox" name="removeHeroImage" /> إزالة الصورة الحالية</label>}
        </div>
        <Field label="الشريط المتحرك (كل سطر كلمة)" name="marquee" value={s.marquee.join("\n")} area />
      </section>

      <section className="panel">
        <h2 className="display">الأقسام</h2>
        <Field label="عنوان المنيو" name="menuTitle" value={s.menuTitle} />
        <div className="grid-2">
          <Field label="عنوان قسم الولاء" name="loyaltyTitle" value={s.loyaltyTitle} />
          <Field label="عنوان القصة" name="storyTitle" value={s.storyTitle} />
        </div>
        <Field label="نص قسم الولاء" name="loyaltyText" value={s.loyaltyText} area />
        <Field label="نص القصة" name="storyText" value={s.storyText} area />
      </section>

      <section className="panel">
        <h2 className="display">الألوان</h2>
        <div className="grid-3">
          <div className="field"><label>اللون الأساسي (ماتشا)</label><input type="color" name="colorPrimary" defaultValue={s.colorPrimary} /></div>
          <div className="field"><label>لون الخلفية (وردي)</label><input type="color" name="colorBackground" defaultValue={s.colorBackground} /></div>
          <div className="field"><label>اللون الغامق</label><input type="color" name="colorAccent" defaultValue={s.colorAccent} /></div>
        </div>
      </section>

      <section className="panel">
        <h2 className="display">الحسابات</h2>
        <div className="grid-3">
          <Field label="إنستقرام" name="instagram" value={s.instagram} dir="ltr" hint="https://..." />
          <Field label="تيك توك" name="tiktok" value={s.tiktok} dir="ltr" />
          <Field label="واتساب" name="whatsapp" value={s.whatsapp} dir="ltr" hint="https://wa.me/9665xxxxxxxx" />
        </div>
      </section>

      <section className="panel">
        <h2 className="display">صور بطاقة الختم</h2>
        <p className="hint">صورة لكل عدد أختام (٠ إلى ٦). العميل يشوف الصورة اللي تطابق عدد أختامه بعد كل ختم.</p>
        <div className="stamp-grid">
          {stampPreviews.map((src, i) => (
            <div key={i} className="field">
              <label>{i} أختام</label>
              <img src={src} alt="" style={{ borderRadius: 10, border: "1px solid #ccc" }} />
              <input type="file" name={`stamp${i}`} accept="image/jpeg,image/png,image/webp" />
            </div>
          ))}
        </div>
        <label className="hint"><input type="checkbox" name="resetStamps" /> رجّع الصور الأصلية</label>
      </section>

      <div className="save-bar">
        {state?.error && <div className="alert" role="alert">{state.error}</div>}
        {state?.ok && <div className="alert ok">{state.ok}</div>}
        <button className="btn" disabled={pending}>{pending ? "يحفظ…" : "حفظ التعديلات"}</button>
      </div>
    </form>
  );
}
