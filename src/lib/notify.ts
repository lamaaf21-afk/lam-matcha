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
