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
  fulfillment: z.enum(["pickup", "delivery"], { message: "اختر استلام أو توصيل" }),
  address: z
    .object({
      district: z.string().trim().min(2, "اكتب الحي").max(60),
      street: z.string().trim().min(3, "اكتب الشارع أو وصف المكان").max(160),
      unit: z.string().trim().max(40).optional().default(""),
      shortAddress: z.string().trim().max(12).optional().default(""),
      driverNote: z.string().trim().max(160).optional().default(""),
      mapLink: z
        .string()
        .trim()
        .max(300)
        .refine((v) => v === "" || /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|wa\.me|maps\.apple\.com)\/?\S*$/i.test(v), "رابط الموقع لازم يكون من قوقل ماب أو واتساب")
        .optional()
        .default(""),
      lat: z.number().min(16, "موقعك برا نطاق التوصيل").max(33, "موقعك برا نطاق التوصيل").optional(),
      lng: z.number().min(34, "موقعك برا نطاق التوصيل").max(56, "موقعك برا نطاق التوصيل").optional(),
    })
    .optional()
    .nullable(),
});

export const uuidSchema = z.string().uuid();
