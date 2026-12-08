import type { Metadata } from "next";
import { MaintenancePage } from "@/components/Shell";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "معاينة صفحة الصيانة", robots: { index: false } };
export const dynamic = "force-dynamic";

/** معاينة: نفس الصفحة اللي يشوفها الزبون وقت الصيانة */
export default async function MaintenancePreview() {
  return <MaintenancePage settings={await getSettings()} />;
}
