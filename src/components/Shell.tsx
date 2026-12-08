import { CartProvider } from "./CartContext";
import { CartDrawer } from "./CartDrawer";
import { Header } from "./Header";
import { ActiveOrderBar } from "./ActiveOrderBar";
import { activePromoPercent, type SiteSettings } from "@/lib/settings";
import { isAdminSession } from "@/lib/admin";

export async function Shell({ settings, children }: { settings: SiteSettings; children: React.ReactNode }) {
  const vars = {
    "--matcha": settings.colorPrimary,
    "--pink": settings.colorBackground,
    "--forest": settings.colorAccent,
  } as React.CSSProperties;
  // وضع الصيانة: الزبون يشوف صفحة الصيانة، وصاحبة المتجر (داخلة لوحة التحكم) تشوف الموقع عادي
  const adminPreview = settings.maintenanceMode && (await isAdminSession());
  if (settings.maintenanceMode && !adminPreview) {
    return <MaintenancePage settings={settings} />;
  }
  return (
    <CartProvider>
      {adminPreview && (
        <div className="announce" style={{ background: "#d33a2c" }}>🛠️ وضع الصيانة شغّال — انتِ تشوفين الموقع لأنك داخلة لوحة التحكم.{" "}
          <a href="/maintenance-preview" style={{ color: "inherit", textDecoration: "underline", fontWeight: 800 }}>شوفي وش يطلع للزبائن ←</a></div>
      )}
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

/** صفحة الصيانة اللي يشوفها الزبون */
export function MaintenancePage({ settings }: { settings: SiteSettings }) {
  const vars = {
    "--matcha": settings.colorPrimary,
    "--pink": settings.colorBackground,
    "--forest": settings.colorAccent,
  } as React.CSSProperties;
  return (
    <main className="maintenance" style={{ ...vars }}>
      <img src="/brand/logo.png" alt="LAM MATCHA" className="maintenance-logo" />
      <h1 className="display">{settings.maintenanceText || "نرجع قريب 💚"}</h1>
      <img src="/brand/mascot-wave.png" alt="" className="maintenance-mascot" />
      {settings.instagram && /^https:\/\//.test(settings.instagram) && (
        <a className="btn" href={settings.instagram} target="_blank" rel="noopener noreferrer">تابعنا على إنستقرام</a>
      )}
    </main>
  );
}
