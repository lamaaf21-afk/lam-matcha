import "server-only";

/** تنبيه خارجي اختياري لصاحبة المتجر (بريد عبر Resend و/أو تيليجرام).
 *  التنبيهات تُحفظ دائماً في لوحة التحكم حتى لو ما انضبط أي منهم. */
export async function notifyOwner(title: string, body: string, link?: string) {
  const text = `${title}\n${body}${link ? `\n${link}` : ""}`;
  const jobs: Promise<unknown>[] = [];

  const { RESEND_API_KEY, NOTIFY_EMAIL, NOTIFY_FROM_EMAIL, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
  if (RESEND_API_KEY && NOTIFY_EMAIL && NOTIFY_FROM_EMAIL) {
    jobs.push(
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: NOTIFY_FROM_EMAIL, to: [NOTIFY_EMAIL], subject: title, text }),
      }),
    );
  }
  if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
    jobs.push(
      fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text }),
      }),
    );
  }
  const results = await Promise.allSettled(jobs);
  results.forEach((r) => r.status === "rejected" && console.error("notify failed", r.reason));
}

type NotifyItem = { name: string; qty: number; options?: { group: string; choice: string }[] };

/** سطور الطلب للتنبيه: "2× كلاسيك ماتشا (الحليب: فانيليا)" */
export function orderLines(items: unknown, notes?: string | null): string {
  const list = Array.isArray(items) ? (items as NotifyItem[]) : [];
  const lines = list.map((i) => {
    const opts = (i.options ?? []).map((o) => `${o.group}: ${o.choice}`).join("، ");
    return `${i.qty}× ${i.name}${opts ? ` (${opts})` : ""}`;
  });
  if (notes) lines.push(`ملاحظة: ${notes}`);
  return lines.join("\n");
}

/** رسالة تجربة لتيليجرام من لوحة التحكم، وترجع السبب إذا فشلت */
export async function sendTelegramTest(): Promise<{ ok: boolean; error?: string }> {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) return { ok: false, error: "مفاتيح تيليجرام مو موجودة في Vercel، أو ما سويتي Redeploy بعد إضافتها." };
  try {
    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: "✅ تجربة إشعارات لام ماتشا\nإذا وصلتك هذي الرسالة، طلبات الموقع بتوصل هنا." }),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => null)) as { description?: string } | null;
    const d = body?.description ?? "";
    if (res.status === 401) return { ok: false, error: "التوكن غلط. انسخيه من BotFather مرة ثانية." };
    if (/chat not found/i.test(d)) return { ok: false, error: "رقم القروب غلط، أو البوت مو مضاف للقروب." };
    if (/kicked|not a member|forbidden/i.test(d)) return { ok: false, error: "البوت مو عضو في القروب. أضيفيه وجربي مرة ثانية." };
    if (/upgraded to a supergroup/i.test(d)) return { ok: false, error: "القروب تغيّر رقمه. افتحيه في web.telegram.org/a وانسخي الرقم الجديد." };
    return { ok: false, error: `تيليجرام رفض: ${d || res.status}` };
  } catch {
    return { ok: false, error: "ما قدرنا نوصل لتيليجرام، جربي بعد شوي." };
  }
}

type Addr = { district?: string; street?: string; unit?: string; shortAddress?: string; driverNote?: string; mapLink?: string; lat?: number; lng?: number };

/** سطور العنوان ورابط الخريطة لطلبات التوصيل (فاضي للاستلام) */
export function deliveryLines(fulfillment: unknown, address: unknown): string {
  if (fulfillment !== "delivery" || !address || typeof address !== "object") return "";
  const a = address as Addr;
  const lines = [`📍 ${[a.district, a.street, a.unit, a.shortAddress].filter(Boolean).join("، ")}`];
  if (a.driverNote) lines.push(`ملاحظة للمندوب: ${a.driverNote}`);
  if (a.mapLink) lines.push(`🗺️ ${a.mapLink}`);
  else if (typeof a.lat === "number" && typeof a.lng === "number") lines.push(`🗺️ https://www.google.com/maps?q=${a.lat.toFixed(6)},${a.lng.toFixed(6)}`);
  return "\n" + lines.join("\n");
}
