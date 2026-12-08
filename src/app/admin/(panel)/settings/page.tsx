import { SettingsForm } from "@/components/admin/SettingsForm";
import { requireAdmin } from "@/lib/admin";
import { deliveryZone, getSettings, stampImageFor } from "@/lib/settings";

export default async function SettingsPage() {
  const { supabase } = await requireAdmin();
  const s = await getSettings();
  const { data: priv } = await supabase.from("private_settings").select("pickup_map_url,pickup_note").eq("id", 1).maybeSingle();
  return (
    <>
      <h1 className="display" style={{ fontSize: 38, margin: "0 0 16px" }}>الواجهة والنصوص</h1>
      <SettingsForm settings={s} zone={deliveryZone(s)} pickup={{ mapUrl: priv?.pickup_map_url ?? "", note: priv?.pickup_note ?? "", ready: Boolean(priv) }} stampPreviews={Array.from({ length: 7 }, (_, i) => stampImageFor(s, i))} />
    </>
  );
}
