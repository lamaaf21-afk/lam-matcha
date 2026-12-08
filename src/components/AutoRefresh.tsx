"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** يحدّث الصفحة كل فترة (لوحة التحكم: طلبات جديدة، صفحة الطلب: حالة التحضير) */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    // الجوال يوقف المؤقت لما الصفحة بالخلفية، فنحدّث أول ما يرجع لها العميل
    const onShow = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    window.addEventListener("pageshow", onShow);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
      window.removeEventListener("pageshow", onShow);
    };
  }, [router, seconds]);
  return null;
}
