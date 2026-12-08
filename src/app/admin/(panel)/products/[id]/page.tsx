import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/admin";
import { parseGroups } from "@/lib/options";
import { uuidSchema } from "@/lib/validation";
import { deleteProductAction } from "../../../actions";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const { data } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  return (
    <>
      <h1 className="display" style={{ fontSize: 36, margin: "0 0 16px" }}>تعديل: {data.name}</h1>
      <ProductForm product={{ ...data, options: parseGroups(data.options) }} />
      <form action={deleteProductAction} style={{ marginTop: 24 }}>
        <input type="hidden" name="id" value={data.id} />
        <button className="btn btn-light btn-sm" style={{ color: "var(--red)" }}>حذف المنتج نهائياً</button>
        <span className="hint" style={{ marginInlineStart: 12 }}>لو تبي تخفيه مؤقتاً، شيل علامة «ظاهر في الموقع» بدل الحذف.</span>
      </form>
    </>
  );
}
