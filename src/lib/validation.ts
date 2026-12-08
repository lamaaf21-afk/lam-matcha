import { z } from "zod";

export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, "").replace(/^\+966/, "0").replace(/^966/, "0"))
  .pipe(z.string().regex(/^05[0-9]{8}$/, "رقم الجوال لازم يكون بصيغة 05xxxxxxxx"));

export const orderRequestSchema = z.object({
  name: z.string().trim().min(2, "الاسم قصير").max(60),
  phone: phoneSchema,
  notes: z.string().trim().max(300).optional().default(""),
  items: z
    .array(
      z.object({
        id: z.string().uuid(),
        qty: z.number().int().min(1).max(20),
        options: z.record(z.string().max(40), z.string().max(40)).optional().default({}),
      }),
    )
    .min(1, "السلة فاضية")
    .max(30),
  freeCupKey: z.string().max(400).optional().nullable(),
});

export const uuidSchema = z.string().uuid();
