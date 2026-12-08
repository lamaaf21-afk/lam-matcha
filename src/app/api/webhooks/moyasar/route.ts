import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { confirmPaymentForOrder } from "@/lib/orders";
import { uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** ميسر يرسل هنا عند نجاح الدفع — احتياط لو العميل سكّر الصفحة قبل الرجوع للموقع */
export async function POST(req: Request) {
  const secret = process.env.MOYASAR_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ ok: false }, { status: 503 });

  const body = (await req.json().catch(() => null)) as
    | { secret_token?: string; type?: string; data?: { id?: string; metadata?: { order_id?: string } } }
    | null;
  if (!body?.secret_token || !safeEqual(body.secret_token, secret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (body.type !== "payment_paid") return NextResponse.json({ ok: true });

  const orderId = uuidSchema.safeParse(body.data?.metadata?.order_id);
  const paymentId = body.data?.id;
  if (!orderId.success || !paymentId) return NextResponse.json({ ok: true });

  // ما نعتمد على محتوى الـ webhook: نجيب الدفع من ميسر بالمفتاح السري ونتحقق منه
  await confirmPaymentForOrder(orderId.data, paymentId);
  return NextResponse.json({ ok: true });
}
