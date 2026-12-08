import { z } from "zod";

/** مجموعة خيارات للمنتج، مثل: نوع الحليب (إجباري) → فانيليا / جوز الهند */
export const optionChoiceSchema = z.object({
  label: z.string().trim().min(1).max(40),
  price_halalas: z.number().int().min(0).max(100000).default(0),
});
export const optionGroupSchema = z.object({
  name: z.string().trim().min(1).max(40),
  required: z.boolean().default(true),
  choices: z.array(optionChoiceSchema).min(1).max(12),
});
export const optionGroupsSchema = z.array(optionGroupSchema).max(6);

export type OptionChoice = z.infer<typeof optionChoiceSchema>;
export type OptionGroup = z.infer<typeof optionGroupSchema>;
/** الاختيار: اسم المجموعة → اسم الخيار */
export type Selection = Record<string, string>;

export function parseGroups(raw: unknown): OptionGroup[] {
  const r = optionGroupsSchema.safeParse(raw);
  return r.success ? r.data : [];
}

/** يتحقق من الاختيارات ويرجّع سعر الإضافات، أو رسالة خطأ */
export function resolveSelection(
  groups: OptionGroup[],
  selection: Selection,
): { ok: true; extra: number; picked: { group: string; choice: string }[] } | { ok: false; error: string } {
  let extra = 0;
  const picked: { group: string; choice: string }[] = [];
  for (const g of groups) {
    const choiceLabel = selection[g.name];
    if (!choiceLabel) {
      if (g.required) return { ok: false, error: `لازم تختار ${g.name}` };
      continue;
    }
    const c = g.choices.find((x) => x.label === choiceLabel);
    if (!c) return { ok: false, error: `خيار غير صالح في ${g.name}` };
    extra += c.price_halalas;
    picked.push({ group: g.name, choice: c.label });
  }
  for (const key of Object.keys(selection)) {
    if (!groups.some((g) => g.name === key)) return { ok: false, error: "خيار غير صالح" };
  }
  return { ok: true, extra, picked };
}

export function selectionKey(productId: string, selection: Selection) {
  const parts = Object.keys(selection).sort().map((k) => `${k}=${selection[k]}`);
  return [productId, ...parts].join("|");
}
