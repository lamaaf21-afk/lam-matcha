"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveProductAction } from "@/app/admin/actions";
import type { OptionGroup } from "@/lib/options";
import type { Product } from "@/lib/products";
import { ProductCard } from "../ProductCard";
import { CartProvider } from "../CartContext";

type Group = { name: string; required: boolean; choices: { label: string; price: string }[] };

function toGroups(o: OptionGroup[]): Group[] {
  return o.map((g) => ({ name: g.name, required: g.required, choices: g.choices.map((c) => ({ label: c.label, price: c.price_halalas ? String(c.price_halalas / 100) : "" })) }));
}
function fromGroups(g: Group[]): OptionGroup[] {
  return g
    .map((x) => ({
      name: x.name.trim(),
      required: x.required,
      choices: x.choices.filter((c) => c.label.trim()).map((c) => ({ label: c.label.trim(), price_halalas: Math.round((Number(c.price) || 0) * 100) })),
    }))
    .filter((x) => x.name || x.choices.length);
}

/** المنتج الجديد يبدأ بالإضافات الثابتة (تقدرين تحذفينها) */
const DEFAULT_EXTRAS: OptionGroup[] = [
  { name: "اكسترا ماتشا", required: false, choices: [{ label: "أضف", price_halalas: 100 }] },
  { name: "اكسترا فوم", required: false, choices: [{ label: "أضف", price_halalas: 100 }] },
];

export function ProductForm({ product }: { product?: Product & { created_at?: string } }) {
  const [state, action, pending] = useActionState(saveProductAction, undefined);
  const [groups, setGroups] = useState<Group[]>(toGroups(product?.options ?? DEFAULT_EXTRAS));
  const [preview, setPreview] = useState({
    name: product?.name ?? "",
    name_en: product?.name_en ?? "",
    description: product?.description ?? "",
    price: product ? String(product.price_halalas / 100) : "22",
    badge: product?.badge ?? "",
    allergens: product?.allergens ?? "",
  });
  const [imgPreview, setImgPreview] = useState<string | null>(product?.image_url ?? null);

  const upd = (i: number, fn: (g: Group) => Group) => setGroups((gs) => gs.map((g, j) => (j === i ? fn(g) : g)));
  const onText = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setPreview((p) => ({ ...p, [e.target.name]: e.target.value }));

  return (
    <div className="product-editor">
      <form action={action} className="panel">
        {product && <input type="hidden" name="id" value={product.id} />}
        <input type="hidden" name="options" value={JSON.stringify(fromGroups(groups))} />

        <div className="grid-2">
          <div className="field"><label>اسم المنتج *</label><input name="name" required maxLength={80} defaultValue={preview.name} onChange={onText} /></div>
          <div className="field"><label>الاسم بالإنجليزي</label><input name="name_en" maxLength={80} defaultValue={preview.name_en} onChange={onText} dir="ltr" /></div>
          <div className="field"><label>السعر (ريال) *</label><input name="price" type="number" step="0.01" min="0" required defaultValue={preview.price} onChange={onText} dir="ltr" /></div>
          <div className="field"><label>علامة مميزة (مثل: الأفضل مبيعاً)</label><input name="badge" maxLength={30} defaultValue={preview.badge} onChange={onText} /></div>
        </div>
        <div className="field"><label>الوصف</label><textarea name="description" maxLength={500} defaultValue={preview.description} onChange={onText} /></div>
        <div className="field"><label>مسببات الحساسية</label><input name="allergens" maxLength={120} defaultValue={preview.allergens} onChange={onText} placeholder="مثلاً: صويا، قرفة" /></div>

        <div className="field">
          <label>صورة المنتج (JPG / PNG / WEBP — حتى ٥ ميجا)</label>
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setImgPreview(URL.createObjectURL(f));
            }}
          />
          {product?.image_url && <label className="hint"><input type="checkbox" name="remove_image" /> إزالة الصورة الحالية</label>}
          <span className="hint">بدون صورة؟ تظهر شخصية لام ماتشا بدالها.</span>
        </div>

        <fieldset className="options-editor">
          <legend>خيارات المنتج</legend>
          <p className="hint" style={{ marginTop: 0 }}>مثل «نوع الحليب: فانيليا / جوز الهند». الإجباري لازم العميل يختاره قبل الإضافة للسلة.</p>
          {groups.map((g, i) => (
            <div key={i} className="opt-edit">
              <div className="row" style={{ gap: 8 }}>
                <input className="input" placeholder="اسم المجموعة (مثلاً: نوع الحليب)" value={g.name} onChange={(e) => upd(i, (x) => ({ ...x, name: e.target.value }))} />
                <label style={{ whiteSpace: "nowrap", fontWeight: 700 }}>
                  <input type="checkbox" checked={g.required} onChange={(e) => upd(i, (x) => ({ ...x, required: e.target.checked }))} /> إجباري
                </label>
                <button type="button" className="icon-btn" aria-label="حذف المجموعة" onClick={() => setGroups((gs) => gs.filter((_, j) => j !== i))}>🗑</button>
              </div>
              {g.choices.map((c, k) => (
                <div key={k} className="row" style={{ gap: 8 }}>
                  <input className="input" placeholder="الخيار (مثلاً: فانيليا)" value={c.label} onChange={(e) => upd(i, (x) => ({ ...x, choices: x.choices.map((y, m) => (m === k ? { ...y, label: e.target.value } : y)) }))} />
                  <input className="input" style={{ maxWidth: 130 }} type="number" min="0" step="0.5" placeholder="+ سعر" value={c.price} onChange={(e) => upd(i, (x) => ({ ...x, choices: x.choices.map((y, m) => (m === k ? { ...y, price: e.target.value } : y)) }))} dir="ltr" />
                  <button type="button" className="icon-btn" aria-label="حذف الخيار" onClick={() => upd(i, (x) => ({ ...x, choices: x.choices.filter((_, m) => m !== k) }))}>×</button>
                </div>
              ))}
              <button type="button" className="btn btn-light btn-sm" onClick={() => upd(i, (x) => ({ ...x, choices: [...x.choices, { label: "", price: "" }] }))}>+ خيار</button>
            </div>
          ))}
          <button type="button" className="btn btn-light btn-sm" onClick={() => setGroups((gs) => [...gs, { name: "", required: true, choices: [{ label: "", price: "" }, { label: "", price: "" }] }])}>
            + مجموعة خيارات
          </button>
        </fieldset>

        <div className="grid-2">
          <div className="field"><label>الترتيب في المنيو (الأصغر أول)</label><input name="sort" type="number" defaultValue={product?.sort ?? 10} dir="ltr" /></div>
          <div className="field" style={{ alignContent: "end" }}>
            <label><input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> ظاهر في الموقع</label>
            <label><input type="checkbox" name="is_drink" defaultChecked={product?.is_drink ?? true} /> مشروب (يدخل في الكوب المجاني)</label>
          </div>
        </div>

        {state?.error && <div className="alert" role="alert" style={{ marginBottom: 12 }}>{state.error}</div>}
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn" disabled={pending}>{pending ? "يحفظ…" : "حفظ المنتج"}</button>
          <Link href="/admin/products" className="btn btn-light">إلغاء</Link>
        </div>
      </form>

      <div className="editor-preview">
        <div className="hint" style={{ marginBottom: 8, fontWeight: 700 }}>معاينة مباشرة — هكذا يظهر في الموقع:</div>
        <CartProvider>
          <ProductCard
            index={0}
            product={{
              id: product?.id ?? "preview",
              name: preview.name || "اسم المنتج",
              name_en: preview.name_en || null,
              description: preview.description || null,
              price_halalas: Math.round((Number(preview.price) || 0) * 100),
              image_url: imgPreview,
              badge: preview.badge || null,
              allergens: preview.allergens || null,
              options: fromGroups(groups).filter((g) => g.name && g.choices.length),
              is_drink: true,
            }}
          />
        </CartProvider>
      </div>
    </div>
  );
}
