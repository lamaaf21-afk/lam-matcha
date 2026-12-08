import "server-only";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";

/** يتأكد إن المستخدم مسجّل دخول وإنه مشرف — وإلا يحوّله لصفحة الدخول */
export async function requireAdmin() {
  if (!isSupabaseConfigured) redirect("/admin/login?setup=1");
  const supabase = await createSessionClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) redirect("/admin/login?denied=1");
  return { supabase, user };
}


/** هل اللي يتصفح الحين مشرف مسجّل دخول؟ (بدون تحويل) */
export async function isAdminSession(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  try {
    const supabase = await createSessionClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { data } = await supabase.rpc("is_admin");
    return data === true;
  } catch {
    return false;
  }
}
