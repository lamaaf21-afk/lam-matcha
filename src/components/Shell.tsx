import { CartProvider } from "./CartContext";
import { CartDrawer } from "./CartDrawer";
import { Header } from "./Header";
import { ActiveOrderBar } from "./ActiveOrderBar";
import { activePromoPercent, type SiteSettings } from "@/lib/settings";

export function Shell({ settings, children }: { settings: SiteSettings; children: React.ReactNode }) {
  const vars = {
    "--matcha": settings.colorPrimary,
    "--pink": settings.colorBackground,
    "--forest": settings.colorAccent,
  } as React.CSSProperties;
  return (
    <CartProvider>
      <div style={{ ...vars, background: "var(--pink)", minHeight: "100vh", paddingBottom: 24 }}>
        {activePromoPercent(settings) > 0 ? (
          <div className="announce promo-announce">🎉 {settings.promoTitle}: خصم {activePromoPercent(settings)}% {settings.promoText}</div>
        ) : (
          settings.announcement && <div className="announce">{settings.announcement}</div>
        )}
        <Header open={settings.storeOpen} label={settings.storeOpen ? settings.openLabel : settings.closedLabel} />
        {children}
        <ActiveOrderBar />
        <CartDrawer />
      </div>
    </CartProvider>
  );
}
