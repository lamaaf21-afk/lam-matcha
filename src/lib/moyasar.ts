import "server-only";

export type MoyasarPayment = {
  id: string;
  status: string;
  amount: number;
  currency: string;
  metadata?: Record<string, string> | null;
  source?: { type?: string; company?: string } | null;
};

/** نتحقق من الدفع مباشرة من خوادم ميسر بالمفتاح السري — ما نثق بأي شي يرسله المتصفح */
export async function fetchPayment(paymentId: string): Promise<MoyasarPayment | null> {
  const key = process.env.MOYASAR_SECRET_KEY;
  if (!key || !/^[a-zA-Z0-9_-]{8,64}$/.test(paymentId)) return null;
  const res = await fetch(`https://api.moyasar.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as MoyasarPayment;
}
