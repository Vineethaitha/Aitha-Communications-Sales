import { z } from 'zod';

const optNum = (schema: z.ZodNumber) =>
  z.preprocess((v) => (v === '' || v == null || (typeof v === 'number' && Number.isNaN(v)) ? null : Number(v)), schema.nullable());
const reqNum = (schema: z.ZodNumber) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), schema);

export const productSchema = z
  .object({
    brand_id: z.string().uuid('Choose a brand'),
    model: z.string().trim().min(1, 'Model is required'),
    model_number: z.string().optional(),
    variant: z.string().optional(),
    ram_gb: reqNum(z.number({ required_error: 'Required' }).int().positive()),
    storage_gb: reqNum(z.number({ required_error: 'Required' }).int().positive()),
    processor: z.string().optional(),
    display: z.string().optional(),
    battery_mah: optNum(z.number().int().positive()),
    main_camera_mp: optNum(z.number().positive()),
    camera_details: z.string().optional(),
    has_5g: z.boolean(),
    image_path: z.string().nullable().optional(),
    selling_price: reqNum(z.number({ required_error: 'Selling price is required' }).positive()),
    mrp: optNum(z.number().positive()),
    purchase_cost: optNum(z.number().nonnegative()),
    min_selling_price: optNum(z.number().positive()),
    recommendation_rating: z.number().int().min(1).max(5),
    recommendation_reason: z
      .enum(['high_margin', 'manufacturer_scheme', 'stock_clearance', 'dealer_incentive', 'limited_offer', 'business_priority', 'other'])
      .nullable()
      .optional(),
    admin_notes: z.string().optional(),
    low_stock_threshold: reqNum(z.number().int().nonnegative()),
    opening_stock: optNum(z.number().int().nonnegative()),
    is_active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.mrp != null && v.selling_price > v.mrp)
      ctx.addIssue({ code: 'custom', path: ['selling_price'], message: 'Selling price cannot exceed MRP' });
    if (v.min_selling_price != null && v.min_selling_price > v.selling_price)
      ctx.addIssue({ code: 'custom', path: ['min_selling_price'], message: 'Minimum price cannot exceed selling price' });
  });

export type ProductFormValues = z.infer<typeof productSchema>;
