import type { Metadata, Viewport } from "next";
import "@fontsource/rubik/700.css";
import "@fontsource/rubik/800.css";
import "@fontsource/rubik/900.css";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "./globals.css";
import { SITE_URL } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "لام ماتشا | Lam Matcha — Sip of Happiness", template: "%s | لام ماتشا" },
  description: "ماتشا طازجة مخفوقة بحب. اطلب أونلاين، ادفع بـ Apple Pay، واجمع أختامك للكوب المجاني.",
  icons: { icon: "/brand/favicon.png", apple: "/brand/favicon.png" },
  openGraph: { title: "لام ماتشا — Sip of Happiness", images: ["/brand/og.png"], locale: "ar_SA", type: "website" },
};

export const viewport: Viewport = { themeColor: "#fdebfb" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
