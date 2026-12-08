"use client";

import { useState } from "react";
import { applyPromo, formatSAR } from "@/lib/format";
import { resolveSelection, selectionKey, type Selection } from "@/lib/options";
import type { Product } from "@/lib/products";
import { Burst } from "./Burst";
import { useCart } from "./CartContext";

export function ProductCard({ product, index, promo = 0 }: { product: Omit<Product, "active" | "sort">; index: number; promo?: number }) {
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [selection, setSelection] = useState<Selection>({});
  const [error, setError] = useState("");
  const mascot = index % 2 === 0 ? "/brand/mascot-thumbs.png" : "/brand/mascot-wave.png";

  const resolved = resolveSelection(product.options, selection);
  const fullUnit = product.price_halalas + (resolved.ok ? resolved.extra : 0);
  const unit = applyPromo(fullUnit, promo);

  function onAdd() {
    if (!resolved.ok) {
      setError(resolved.error);
      return;
    }
    add(
      {
        key: selectionKey(product.id, selection),
        id: product.id,
        name: product.name,
        price: unit,
        options: selection,
        image: product.image_url,
        isDrink: product.is_drink,
      },
      qty,
    );
    setQty(1);
    setError("");
  }

  return (
    <article className="product">
      {promo > 0 && <div className="promo-tag" dir="ltr">-{promo}%</div>}
      {product.badge && (
        <div className="badge">
          <Burst points={12} />
          <span>{product.badge}</span>
        </div>
      )}
      <h3 className="product-name display">{product.name}</h3>
      {product.name_en && <div className="product-en">{product.name_en.toUpperCase()}</div>}
      <div className="product-media">
        {product.image_url ? (
          <img className="photo" src={product.image_url} alt={product.name} loading="lazy" />
        ) : (
          <img className="mascot" src={mascot} alt="" loading="lazy" />
        )}
      </div>
      {product.description && <p className="product-desc">{product.description}</p>}

      {product.options.map((g) => (
        <fieldset key={g.name} className="opt-group">
          <legend>
            {g.name} {g.required ? <span className="req">إجباري</span> : <span className="hint">اختياري</span>}
          </legend>
          <div className="chips">
            {g.choices.map((c) => {
              const active = selection[g.name] === c.label;
              return (
                <button
                  type="button"
                  key={c.label}
                  className={`chip${active ? " active" : ""}`}
                  aria-pressed={active}
                  onClick={() => {
                    setError("");
                    setSelection((s) => {
                      const next = { ...s };
                      if (active && !g.required) delete next[g.name];
                      else next[g.name] = c.label;
                      return next;
                    });
                  }}
                >
                  {c.label}
                  {c.price_halalas > 0 && <small dir="ltr"> +{formatSAR(c.price_halalas)}</small>}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      {product.allergens && <p className="allergens">مسببات الحساسية: {product.allergens}</p>}

      <div className="qty">
        <button onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="زيادة الكمية">+</button>
        <output aria-live="polite">{qty}</output>
        <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="إنقاص الكمية">−</button>
      </div>
      {error && <div className="opt-error" role="alert">{error}</div>}
      <button className="btn btn-block" onClick={onAdd}>
        أضف للسلة ·{" "}
        {promo > 0 && <s className="was" dir="ltr">{formatSAR(fullUnit * qty)}</s>}
        <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{formatSAR(unit * qty)}</span>
      </button>
    </article>
  );
}
