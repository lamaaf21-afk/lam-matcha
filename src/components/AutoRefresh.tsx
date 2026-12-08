"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** يحدّث الصفحة كل فترة (لوحة التحكم: طلبات جديدة، صفحة الطلب: حالة التحضير) */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
