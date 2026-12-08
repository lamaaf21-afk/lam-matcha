import "server-only";
import type { createSessionClient } from "@/lib/supabase/server";

const H3 = 3 * 60 * 60 * 1000;
export const PAID_STATUSES = ["paid", "preparing", "ready", "out_for_delivery", "completed"];

export type DayRow = { day: string; orders: number; applepay: number; card: number; other: number; gross: number; fees: number; net: number; freeCups: number };

export function monthRange(m?: string) {
  const now = new Date(Date.now() + H3);
  const valid = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : now.toISOString().slice(0, 7);
  const [y, mo] = valid.split("-").map(Number);
  const start = Date.UTC(y, mo - 1, 1) - H3;
  const end = Date.UTC(y, mo, 1) - H3;
  return { month: valid, startIso: new Date(start).toISOString(), endIso: new Date(end).toISOString(), days: new Date(Date.UTC(y, mo, 0)).getUTCDate() };
}

/** الرسوم تقديرية حسب النسبة اللي تحطها صاحبة المتجر — المرجع النهائي كشف بوابة الدفع */
export function estimateFee(totalHalalas: number, pct: number, fixedSar: number) {
  return Math.round((totalHalalas * pct) / 100 + fixedSar * 100);
}

export async function buildMonth(supabase: Awaited<ReturnType<typeof createSessionClient>>, m: string | undefined, pct: number, fixedSar: number) {
  const r = monthRange(m);
  const { data } = await supabase
    .from("orders")
    .select("total_halalas,payment_method,status,is_free_cup,paid_at,created_at")
    .in("status", [...PAID_STATUSES, "free_confirmed", "cancelled"])
    .or("payment_method.is.null,payment_method.neq.test") // الطلبات التجريبية ما تنحسب
    .gte("created_at", r.startIso)
    .lt("created_at", r.endIso)
    .limit(20000);
  const rows: DayRow[] = Array.from({ length: r.days }, (_, i) => ({
    day: `${r.month}-${String(i + 1).padStart(2, "0")}`, orders: 0, applepay: 0, card: 0, other: 0, gross: 0, fees: 0, net: 0, freeCups: 0,
  }));
  let cancelledPaid = 0;
  for (const o of data ?? []) {
    const d = new Date(Date.parse(o.created_at) + H3).getUTCDate() - 1;
    const row = rows[d];
    if (!row) continue;
    if (o.is_free_cup) row.freeCups += 1;
    if (o.status === "cancelled") {
      if (o.paid_at && o.total_halalas > 0) cancelledPaid += o.total_halalas;
      continue;
    }
    if (o.total_halalas <= 0) continue;
    row.orders += 1;
    row.gross += o.total_halalas;
    if (o.payment_method === "applepay") row.applepay += o.total_halalas;
    else if (o.payment_method === "creditcard") row.card += o.total_halalas;
    else row.other += o.total_halalas;
    const fee = estimateFee(o.total_halalas, pct, fixedSar);
    row.fees += fee;
    row.net += o.total_halalas - fee;
  }
  const total = rows.reduce(
    (t, x) => ({ ...t, orders: t.orders + x.orders, applepay: t.applepay + x.applepay, card: t.card + x.card, other: t.other + x.other, gross: t.gross + x.gross, fees: t.fees + x.fees, net: t.net + x.net, freeCups: t.freeCups + x.freeCups }),
    { day: "المجموع", orders: 0, applepay: 0, card: 0, other: 0, gross: 0, fees: 0, net: 0, freeCups: 0 } as DayRow,
  );
  return { ...r, rows, total, cancelledPaid };
}
