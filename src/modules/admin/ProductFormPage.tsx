import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, ImagePlus, Lock, Plus, Trash2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { productSchema, type ProductFormValues } from '@/features/admin-data/productSchema';
import { createBrand, deleteProduct, saveProduct, uploadProductImage } from '@/features/admin-data/adminService';
import { useBrands } from '@/features/catalog/hooks';
import { estimateProfit } from '@/features/pricing/profit';
import { RATING_MEANINGS, RECOMMENDATION_REASON_LABELS, type AdminProduct } from '@/types/domain';
import { Button, IconButton } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { RatingInput } from '@/components/common/RatingStars';
import { ProductImage } from '@/components/common/ProductImage';
import { ErrorState } from '@/components/common/States';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatINR, formatDateTime } from '@/lib/utils';
import { useAdminProduct, useInvalidateCatalog } from './hooks';
import { PageHeader } from './AdminLayout';
import { ListingsEditor } from './OnlinePricesPage';
import { PriceHistory } from './PriceHistory';

const defaults: Partial<ProductFormValues> = {
  has_5g: false,
  recommendation_rating: 3,
  low_stock_threshold: 2,
  is_active: true,
  image_path: null,
  recommendation_reason: null,
};

function toForm(p: AdminProduct): ProductFormValues {
  return {
    brand_id: p.brand_id,
    model: p.model,
    model_number: p.model_number ?? '',
    variant: p.variant ?? '',
    ram_gb: p.ram_gb,
    storage_gb: p.storage_gb,
    processor: p.processor ?? '',
    display: p.display ?? '',
    battery_mah: p.battery_mah,
    main_camera_mp: p.main_camera_mp,
    camera_details: p.camera_details ?? '',
    has_5g: p.has_5g,
    image_path: p.image_path,
    selling_price: p.selling_price,
    mrp: p.mrp,
    purchase_cost: p.purchase_cost,
    min_selling_price: p.min_selling_price,
    recommendation_rating: p.recommendation_rating,
    recommendation_reason: p.recommendation_reason,
    admin_notes: p.admin_notes ?? '',
    low_stock_threshold: p.low_stock_threshold,
    opening_stock: null,
    is_active: p.is_active,
  };
}

function Field({ label, error, children, hint, htmlFor }: { label: string; error?: string; children: React.ReactNode; hint?: string; htmlFor?: string }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="px-1 text-xs font-semibold text-brand-red">{error}</p>}
    </div>
  );
}

export function ProductFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const existing = useAdminProduct(id);

  if (isEdit && existing.isLoading) return <Skeleton className="h-96 w-full" />;
  if (isEdit && existing.isError) return <ErrorState error={existing.error} onRetry={() => existing.refetch()} />;
  return <ProductForm key={id ?? 'new'} product={existing.data} />;
}

function ProductForm({ product }: { product?: AdminProduct }) {
  const navigate = useNavigate();
  const invalidate = useInvalidateCatalog();
  const brands = useBrands();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [newBrand, setNewBrand] = useState('');

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: product ? toForm(product) : (defaults as ProductFormValues),
  });
  const { register, control, handleSubmit, setValue, formState } = form;
  const e = formState.errors;
  const [selling, cost, imagePath, rating] = useWatch({ control, name: ['selling_price', 'purchase_cost', 'image_path', 'recommendation_rating'] });
  const { profit, marginPct } = estimateProfit(Number(selling) || null, cost === null || (cost as unknown) === '' ? null : Number(cost));

  useEffect(() => {
    if (product) form.reset(toForm(product));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.updated_at]);

  const save = useMutation({
    mutationFn: (v: ProductFormValues) => saveProduct(v, product?.id),
    onSuccess: (newId) => {
      toast.success(product ? 'Changes saved — salespeople see them now' : 'Phone added');
      invalidate();
      if (!product) navigate(`/admin/products/${newId}`, { replace: true });
    },
    onError: (err: Error & { code?: string }) => toast.error(err.code === '23505' ? 'A phone with this brand, model, RAM, storage and variant already exists' : err.message),
  });

  const del = useMutation({
    mutationFn: () => deleteProduct(product!.id),
    onSuccess: () => {
      toast.success('Phone deleted');
      invalidate();
      navigate('/admin/products');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addBrand = useMutation({
    mutationFn: () => createBrand(newBrand),
    onSuccess: (b) => {
      invalidate();
      setValue('brand_id', b.id, { shouldValidate: true });
      setNewBrand('');
      toast.success(`Brand “${b.name}” added`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true);
    try {
      const path = await uploadProductImage(f);
      setValue('image_path', path, { shouldDirty: true });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4 pb-24" noValidate>
      <IconButton label="Back to products" onClick={() => navigate('/admin/products')}>
        <ArrowLeft size={18} />
      </IconButton>
      <PageHeader kicker={product ? product.brand_name : 'Catalog'} title={product ? product.model : 'Add phone'} description={product ? `Price last updated ${formatDateTime(product.price_updated_at)}` : undefined} />

      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Phone details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-3">
              <ProductImage path={imagePath ?? null} alt="Product" className="h-28 w-24 shrink-0" />
              <div className="flex flex-col justify-center gap-2">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(ev) => onFile(ev.target.files?.[0])} />
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>
                  {!uploading && <ImagePlus />} {imagePath ? 'Change image' : 'Upload image'}
                </Button>
                {imagePath && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setValue('image_path', null, { shouldDirty: true })}>
                    Remove
                  </Button>
                )}
              </div>
            </div>
            <Field label="Brand" error={e.brand_id?.message} htmlFor="brand_id">
              <NativeSelect id="brand_id" {...register('brand_id')}>
                <option value="">Choose brand…</option>
                {brands.data?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <div className="flex gap-2">
              <Input placeholder="New brand name" value={newBrand} onChange={(ev) => setNewBrand(ev.target.value)} aria-label="New brand name" />
              <Button type="button" variant="outline" disabled={!newBrand.trim() || addBrand.isPending} onClick={() => addBrand.mutate()}>
                <Plus /> Add
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Model" error={e.model?.message} htmlFor="model">
                <Input id="model" placeholder="Galaxy M35" {...register('model')} />
              </Field>
              <Field label="Model number" htmlFor="model_number">
                <Input id="model_number" placeholder="SM-M356B" {...register('model_number')} />
              </Field>
              <Field label="RAM (GB)" error={e.ram_gb?.message} htmlFor="ram_gb">
                <Input id="ram_gb" type="number" inputMode="numeric" {...register('ram_gb')} />
              </Field>
              <Field label="Storage (GB)" error={e.storage_gb?.message} htmlFor="storage_gb">
                <Input id="storage_gb" type="number" inputMode="numeric" {...register('storage_gb')} />
              </Field>
            </div>
            <Field label="Variant / colour" htmlFor="variant">
              <Input id="variant" placeholder="Moonlight Blue" {...register('variant')} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Specifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Field label="Processor" htmlFor="processor">
              <Input id="processor" placeholder="Exynos 1380" {...register('processor')} />
            </Field>
            <Field label="Display" htmlFor="display">
              <Input id="display" placeholder='6.6" FHD+ sAMOLED 120Hz' {...register('display')} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Battery (mAh)" error={e.battery_mah?.message} htmlFor="battery_mah">
                <Input id="battery_mah" type="number" inputMode="numeric" {...register('battery_mah')} />
              </Field>
              <Field label="Main camera (MP)" error={e.main_camera_mp?.message} htmlFor="main_camera_mp">
                <Input id="main_camera_mp" type="number" inputMode="decimal" step="0.1" {...register('main_camera_mp')} />
              </Field>
            </div>
            <Field label="Camera details" htmlFor="camera_details">
              <Input id="camera_details" placeholder="50MP OIS + 8MP UW + 2MP macro, 13MP front" {...register('camera_details')} />
            </Field>
            <label className="flex items-center justify-between rounded-2xl p-4 ring-1 ring-line">
              <span className="font-semibold">5G</span>
              <Controller control={control} name="has_5g" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pricing</CardTitle>
            <CardDescription>Salespeople see only the selling price and MRP.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Selling price ₹" error={e.selling_price?.message} htmlFor="selling_price">
                <Input id="selling_price" type="number" inputMode="decimal" {...register('selling_price')} />
              </Field>
              <Field label="MRP ₹" error={e.mrp?.message} htmlFor="mrp">
                <Input id="mrp" type="number" inputMode="decimal" {...register('mrp')} />
              </Field>
            </div>
            <div className="space-y-3 rounded-2xl bg-gold/15 p-4 ring-1 ring-gold/60">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-ink">
                <Lock className="h-3.5 w-3.5" /> Admin only — never shown to salespeople
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Purchase cost ₹" error={e.purchase_cost?.message} htmlFor="purchase_cost">
                  <Input id="purchase_cost" type="number" inputMode="decimal" {...register('purchase_cost')} />
                </Field>
                <Field label="Minimum price ₹" error={e.min_selling_price?.message} hint="Sales below this are blocked" htmlFor="min_selling_price">
                  <Input id="min_selling_price" type="number" inputMode="decimal" {...register('min_selling_price')} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Est. profit</p>
                  <p className={cn('text-xl font-extrabold tracking-tight', profit != null && profit < 0 && 'text-brand-red')}>{formatINR(profit)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Margin</p>
                  <p className={cn('text-xl font-extrabold tracking-tight', marginPct != null && marginPct < 0 && 'text-brand-red')}>{marginPct != null ? `${marginPct}%` : '—'}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sales recommendation</CardTitle>
            <CardDescription>Ranks this phone for salespeople. Changes apply instantly.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Controller control={control} name="recommendation_rating" render={({ field }) => <RatingInput value={field.value} onChange={field.onChange} />} />
            <p className="text-sm font-medium">{RATING_MEANINGS[rating ?? 3]}</p>
            <div className="space-y-3 rounded-2xl bg-gold/15 p-4 ring-1 ring-gold/60">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-ink">
                <Lock className="h-3.5 w-3.5" /> Private reason
              </p>
              <Field label="Reason" htmlFor="recommendation_reason">
                <Controller
                  control={control}
                  name="recommendation_reason"
                  render={({ field }) => (
                    <NativeSelect id="recommendation_reason" value={field.value ?? ''} onChange={(ev) => field.onChange(ev.target.value || null)}>
                      <option value="">—</option>
                      {Object.entries(RECOMMENDATION_REASON_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                />
              </Field>
              <Field label="Notes" htmlFor="admin_notes">
                <Textarea id="admin_notes" placeholder="e.g. Samsung Q4 scheme: ₹500 back per unit until 31 Dec" {...register('admin_notes')} />
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inventory & visibility</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {!product ? (
                <Field label="Opening stock" error={e.opening_stock?.message} htmlFor="opening_stock">
                  <Input id="opening_stock" type="number" inputMode="numeric" {...register('opening_stock')} />
                </Field>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-medium">In stock</p>
                  <p className="text-2xl font-bold">{product.stock_qty}</p>
                  <p className="text-xs text-muted-foreground">Change it from Inventory</p>
                </div>
              )}
              <Field label="Low-stock alert at" error={e.low_stock_threshold?.message} htmlFor="low_stock_threshold">
                <Input id="low_stock_threshold" type="number" inputMode="numeric" {...register('low_stock_threshold')} />
              </Field>
            </div>
            <label className="flex items-center justify-between rounded-2xl p-4 ring-1 ring-line">
              <span>
                <span className="block font-semibold">Active</span>
                <span className="text-xs text-muted-foreground">Inactive phones are hidden from salespeople</span>
              </span>
              <Controller control={control} name="is_active" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />
            </label>
            {product && (
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                disabled={del.isPending}
                onClick={() => {
                  if (confirm(`Delete ${product.brand_name} ${product.model}? This cannot be undone.`)) del.mutate();
                }}
              >
                <Trash2 /> Delete phone
              </Button>
            )}
          </CardContent>
        </Card>

        {product && (
          <Card>
            <CardHeader>
              <CardTitle>Online prices</CardTitle>
              <CardDescription>Link the exact Amazon/Flipkart listing (same RAM, storage and variant).</CardDescription>
            </CardHeader>
            <CardContent>
              <ListingsEditor product={product} />
            </CardContent>
          </Card>
        )}
        {product && <PriceHistory productId={product.id} />}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-white/80 px-5 pt-3 shadow-[0_-1px_0_rgb(15_17_21/0.06)] backdrop-blur-xl pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-md justify-end gap-2 md:max-w-3xl">
          <Button type="button" variant="outline" onClick={() => navigate('/admin/products')}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1 sm:flex-none" loading={save.isPending}>
            {product ? 'Save changes' : 'Add phone'}
          </Button>
        </div>
      </div>
    </form>
  );
}
