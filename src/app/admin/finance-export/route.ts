import { requireAdmin } from "@/lib/admin";
import { buildMonth } from "@/lib/finance";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

const sar = (h: number) => (h / 100).toFixed(2);

export async function GET(req: Request) {
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  const m = new URL(req.url).searchParams.get("m") ?? undefined;
  const r = await buildMonth(supabase, m, Number(settings.feePercent) || 0, Number(settings.feeFixed) || 0);
  const head = ["اليوم", "عدد الطلبات المدفوعة", "Apple Pay", "بطاقة", "الإجمالي", "الرسوم التقديرية", "الصافي المتوقع", "أكواب مجانية"];
  const lines = [head, ...[...r.rows, r.total].map((x) => [x.day, x.orders, sar(x.applepay), sar(x.card + x.other), sar(x.gross), sar(x.fees), sar(x.net), x.freeCups])];
  const csv = "﻿" + lines.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lam-matcha-${r.month}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
