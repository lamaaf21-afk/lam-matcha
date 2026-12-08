import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrivedButton } from "@/components/ArrivedButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { ClearCart } from "@/components/ClearCart";
import { OrderProgress } from "@/components/OrderProgress";
import { Price } from "@/components/Price";
import { Shell } from "@/components/Shell";
import { StampButton } from "@/components/StampButton";
import { ReviewForm } from "@/components/ReviewForm";
import { getDeviceCardForOrder } from "@/lib/card";
import { isSupabaseConfigured } from "@/lib/env";
import { addressText, CONFIRMED_STATUSES, confirmPaymentForOrder, type Order } from "@/lib/orders";
import { getSettings, stampImageFor } from "@/lib/settings";
import { createServiceClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "طلبك", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ id?: string; status?: string; message?: string }>;
}) {
  if (!isSupabaseConfigured) notFound();
  const { id } = await params;
  const sp = await searchParams;
  if (!uuidSchema.safeParse(id).success) notFound();

  // الطلب يظهر فقط لنفس الجهاز اللي أنشأه (عن طريق كوكي البطاقة السري)
  const card = await getDeviceCardForOrder(id);
  if (!card) notFound();
  const db = createServiceClient();
  const load = async () =>
    (await db.from("orders").select("*").eq("id", id).eq("card_id", card.id).maybeSingle()).data as Order | null;

  let order = await load();
  if (!order) notFound();

  if (order.status === "pending_payment" && typeof sp.id === "string") {
    await confirmPaymentForOrder(order.id, sp.id);
    order = (await load())!;
  }

  const settings = await getSettings();
  const confirmed = CONFIRMED_STATUSES.includes(order.status);
  const isDelivery = order.fulfillment === "delivery";
  // موقع البيت ما ينقرأ إلا بعد الدفع ولطلبات الاستلام بس
  const pickup = confirmed && !isDelivery
    ? (await db.from("private_settings").select("pickup_map_url,pickup_note").eq("id", 1).maybeSingle()).data
    : null;
  const freshCard = (await getDeviceCardForOrder(id)) ?? card;
  const { data: existingReview } = await db.from("reviews").select("id").eq("order_id", order.id).maybeSingle();

  return (
    <Shell settings={settings}>
      <main className="container page">
        <div className="confirm">
          {confirmed ? (
            <>
              <ClearCart />
              <img className="mascot" src="/brand/mascot-thumbs.png" alt="" />
              <h1 className="display">{order.is_free_cup && order.total_halalas === 0 ? "كوبك المجاني جاي!" : "تم تأكيد طلبك!"}</h1>
              <p style={{ fontSize: 18, margin: 0 }}>
                رقم الطلب <strong dir="ltr">#{order.order_number}</strong>
              </p>
              <div className="fulfill-badge">{isDelivery ? "🛵 طلب توصيل" : "🏠 طلب استلام من المنزل"}</div>
              <OrderProgress status={order.status} prepTime={settings.prepTime} prepNote={settings.prepNote} delivery={isDelivery} />
              {order.status !== "completed" && <AutoRefresh seconds={10} />}
              {isDelivery ? (
                order.address && (
                  <section className="panel pickup-card">
                    <b>عنوان التوصيل</b>
                    <span>{addressText(order.address)}</span>
                    {order.address.driverNote && <span className="hint">ملاحظة للمندوب: {order.address.driverNote}</span>}
                  </section>
                )
              ) : (
                <>
                  {pickup && (pickup.pickup_map_url || pickup.pickup_note) && (
                    <section className="panel pickup-card">
                      <b>موقع الاستلام 📍</b>
                      {pickup.pickup_map_url && (
                        <a className="map-link" href={pickup.pickup_map_url} target="_blank" rel="noopener noreferrer">📍 افتح في خرائط قوقل</a>
                      )}
                      {pickup.pickup_note && <span>{pickup.pickup_note}</span>}
                    </section>
                  )}
                  {order.status !== "completed" && <ArrivedButton key={order.arrived_at ? "a" : "n"} orderId={order.id} alreadyArrived={Boolean(order.arrived_at)} />}
                </>
              )}
              <section className="panel">
                <StampButton
                  orderId={order.id}
                  initialStamps={freshCard.stamps}
                  alreadyAdded={order.stamp_added}
                  eligible={!order.is_free_cup}
                  images={Array.from({ length: 7 }, (_, i) => stampImageFor(settings, i))}
                />
              </section>
              <section className="panel">
                <ReviewForm orderId={order.id} done={Boolean(existingReview)} />
              </section>
            </>
          ) : order.status === "cancelled" ? (
            <>
              <h1 className="display">الطلب ملغي</h1>
              <Link href="/checkout" className="btn">ارجع للسلة</Link>
            </>
          ) : (
            <>
              <img className="mascot" src="/brand/mascot-wave.png" alt="" />
              <h1 className="display">ما اكتمل الدفع</h1>
              <p>
                {sp.status === "failed" && sp.message ? `السبب: ${String(sp.message).slice(0, 140)}. ` : ""}
                طلبك محفوظ لكنه ما يتأكد إلا بعد الدفع.
              </p>
              <Link href="/checkout" className="btn">حاول مرة ثانية</Link>
            </>
          )}

          <section className="panel receipt">
            <h2 className="display" style={{ fontSize: 24, margin: "0 0 8px" }}>تفاصيل الطلب</h2>
            <table>
              <tbody>
                {order.items.map((it, i) => (
                  <tr key={i}>
                    <td>
                      {it.name}
                      {it.options?.length ? <div className="hint">{it.options.map((o) => o.choice).join("، ")}</div> : null}
                    </td>
                    <td className="num">× {it.qty}</td>
                    <td className="num"><Price halalas={it.unit_halalas * it.qty} /></td>
                  </tr>
                ))}
                {(order.delivery_fee_halalas ?? 0) > 0 && (
                  <tr><td>رسوم التوصيل</td><td /><td className="num"><Price halalas={order.delivery_fee_halalas ?? 0} /></td></tr>
                )}
                {order.discount_halalas > 0 && (
                  <tr><td>كوب مجاني</td><td /><td className="num">− <Price halalas={order.discount_halalas} /></td></tr>
                )}
              </tbody>
            </table>
            <div className="row total" style={{ marginTop: 12 }}>
              <span>الإجمالي</span>
              <Price halalas={order.total_halalas} />
            </div>
          </section>
          <Link href="/" className="btn btn-light" style={{ justifySelf: "center" }}>الرئيسية</Link>
        </div>
      </main>
    </Shell>
  );
}
