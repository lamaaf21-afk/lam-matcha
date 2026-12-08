import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";
import { Shell } from "@/components/Shell";
import { isPaymentConfigured, isSupabaseConfigured, MOYASAR_PUBLISHABLE_KEY } from "@/lib/env";
import { getActiveProducts } from "@/lib/products";
import { activePromoPercent, deliveryFeeHalalas, deliveryZone, getSettings } from "@/lib/settings";
import { applyPromo } from "@/lib/format";

export const metadata: Metadata = { title: "إتمام الطلب", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [settings, products] = await Promise.all([getSettings(), getActiveProducts()]);
  const promo = activePromoPercent(settings);
  const catalog = products.map((p) => ({ id: p.id, name: p.name, price: p.price_halalas, isDrink: p.is_drink, options: p.options }));
  return (
    <Shell settings={settings}>
      <main className="container page">
        <h1 className="display" style={{ fontSize: "clamp(34px,5vw,52px)", margin: "16px 0 0" }}>إتمام الطلب</h1>
        <CheckoutForm
          catalog={catalog}
          demo={!isSupabaseConfigured}
          paymentReady={isPaymentConfigured}
          publishableKey={MOYASAR_PUBLISHABLE_KEY}
          promo={promo}
          storeOpen={settings.storeOpen || !isSupabaseConfigured}
          closedLabel={settings.closedLabel}
          pickupEnabled={settings.pickupEnabled}
          deliveryEnabled={settings.deliveryEnabled}
          deliveryFee={deliveryFeeHalalas(settings)}
          zone={deliveryZone(settings)}
        />
      </main>
    </Shell>
  );
}
