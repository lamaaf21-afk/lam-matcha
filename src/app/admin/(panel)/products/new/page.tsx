import { ProductForm } from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/admin";

export default async function NewProduct() {
  await requireAdmin();
  return (
    <>
      <h1 className="display" style={{ fontSize: 36, margin: "0 0 16px" }}>منتج جديد</h1>
      <ProductForm />
    </>
  );
}
