"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Active = { id: string; number: number; status: string; delivery: boolean };

const LABEL: Record<string, string> = {
  paid: "استلمنا طلبك",
  free_confirmed: "استلمنا طلبك",
  preparing: "نحضّر طلبك ☕",
  ready: "طلبك جاهز! تعال استلمه 🔔",
  out_for_delivery: "طلبك بالطريق 🛵",
};

/** شريط يطلع للعميل في كل الصفحات إذا عنده طلب شغّال، يرجعه لصفحة متابعة الطلب */
export function ActiveOrderBar() {
  const path = usePathname();
  const [order, setOrder] = useState<Active | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/orders/active", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => alive && setOrder(d.order ?? null))
        .catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [path]);

  if (!order || path?.startsWith(`/order/${order.id}`)) return null;
  return (
    <Link href={`/order/${order.id}`} className="active-order-bar">
      <span className="dot" aria-hidden />
      <span>
        <b>{LABEL[order.status] ?? "طلبك"}</b> · طلب #{order.number}
      </span>
      <span className="go">تابع طلبك ←</span>
    </Link>
  );
}
