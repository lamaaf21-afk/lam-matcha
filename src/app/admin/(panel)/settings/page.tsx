import { SettingsForm } from "@/components/admin/SettingsForm";
import { requireAdmin } from "@/lib/admin";
import { getSettings, stampImageFor } from "@/lib/settings";

export default async function SettingsPage() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <>
      <h1 className="display" style={{ fontSize: 38, margin: "0 0 16px" }}>الواجهة والنصوص</h1>
      <SettingsForm settings={s} stampPreviews={Array.from({ length: 7 }, (_, i) => stampImageFor(s, i))} />
    </>
  );
}
