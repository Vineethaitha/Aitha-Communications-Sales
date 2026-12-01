import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, createDb, createUser, type Db } from './harness';

let db: Db;
let adminId: string;
let salesId: string;
let inactiveId: string;
let productId: string;
let inactiveProductId: string;

beforeAll(async () => {
  db = await createDb();
  adminId = await createUser(db, 'owner@shop.test', 'admin');
  salesId = await createUser(db, 'sales@shop.test', 'salesperson');
  inactiveId = await createUser(db, 'former@shop.test', 'salesperson');
  await db.query(`update public.profiles set is_active = false where id = $1`, [inactiveId]);

  await asUser(db, adminId, async (tx) => {
    const b = await tx.query<{ id: string }>(`insert into public.brands (name) values ('Samsung') returning id`);
    const p = await tx.query<{ id: string }>(
      `insert into public.products (brand_id, model, ram_gb, storage_gb, selling_price, mrp, recommendation_rating, stock_qty, has_5g)
       values ($1, 'Galaxy M35', 8, 128, 19499, 24999, 5, 3, true) returning id`,
      [b.rows[0].id],
    );
    productId = p.rows[0].id;
    await tx.query(
      `update public.product_confidential
          set purchase_cost = 17000, min_selling_price = 18800,
              recommendation_reason = 'manufacturer_scheme', admin_notes = 'Samsung Q4 scheme ₹500/unit'
        where product_id = $1`,
      [productId],
    );
    const q = await tx.query<{ id: string }>(
      `insert into public.products (brand_id, model, ram_gb, storage_gb, selling_price, is_active)
       values ($1, 'Galaxy Old', 4, 64, 9999, false) returning id`,
      [b.rows[0].id],
    );
    inactiveProductId = q.rows[0].id;
  });
});

describe('confidential data', () => {
  it('admin can read purchase cost, min price and private reason', async () => {
    const rows = await asUser(db, adminId, (tx) =>
      tx.query(`select purchase_cost, min_selling_price, recommendation_reason from public.product_confidential where product_id = $1`, [productId]),
    );
    expect(rows.rows).toEqual([{ purchase_cost: '17000.00', min_selling_price: '18800.00', recommendation_reason: 'manufacturer_scheme' }]);
  });

  it('salesperson gets zero rows from product_confidential', async () => {
    const rows = await asUser(db, salesId, (tx) => tx.query(`select * from public.product_confidential`));
    expect(rows.rows).toHaveLength(0);
  });

  it('salesperson cannot write product_confidential', async () => {
    await asUser(db, salesId, async (tx) => {
      const r = await tx.query(`update public.product_confidential set min_selling_price = 1 where product_id = $1`, [productId]);
      expect(r.affectedRows ?? 0).toBe(0);
      await expect(tx.query(`insert into public.product_confidential (product_id) values (gen_random_uuid())`)).rejects.toThrow();
    });
  });

  it('salesperson gets nothing from admin views, price log, stock movements, sale costs', async () => {
    await asUser(db, salesId, async (tx) => {
      for (const t of ['product_admin_view', 'sales_admin_view', 'price_change_log', 'stock_movements', 'sale_costs']) {
        const r = await tx.query(`select * from public.${t}`);
        expect(r.rows, t).toHaveLength(0);
      }
    });
  });

  it('admin view computes profit and margin', async () => {
    const r = await asUser(db, adminId, (tx) =>
      tx.query<{ est_profit: string; margin_pct: string }>(`select est_profit, margin_pct from public.product_admin_view where id = $1`, [productId]),
    );
    expect(r.rows[0]).toEqual({ est_profit: '2499.00', margin_pct: '12.82' });
  });

  it('products table exposes no confidential columns', async () => {
    const r = await db.query<{ column_name: string }>(
      `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'products'`,
    );
    const cols = r.rows.map((c) => c.column_name);
    for (const banned of ['purchase_cost', 'min_selling_price', 'recommendation_reason', 'admin_notes', 'margin_pct'])
      expect(cols).not.toContain(banned);
  });
});

describe('catalog access', () => {
  it('salesperson sees active products only', async () => {
    const r = await asUser(db, salesId, (tx) => tx.query<{ id: string }>(`select id from public.products`));
    expect(r.rows.map((x) => x.id)).toEqual([productId]);
    expect(r.rows.map((x) => x.id)).not.toContain(inactiveProductId);
  });

  it('salesperson cannot change price, rating or stock', async () => {
    await asUser(db, salesId, async (tx) => {
      const r = await tx.query(`update public.products set selling_price = 1, recommendation_rating = 1, stock_qty = 99 where id = $1`, [productId]);
      expect(r.affectedRows ?? 0).toBe(0);
      await expect(tx.query(`delete from public.products where id = $1`, [productId])).resolves.toMatchObject({ affectedRows: 0 });
    });
  });

  it('anonymous users see nothing', async () => {
    await asUser(db, null, async (tx) => {
      await expect(tx.query(`select * from public.products`)).rejects.toThrow(/permission denied/);
      await expect(tx.query(`select * from public.product_confidential`)).rejects.toThrow(/permission denied/);
    });
  });

  it('deactivated staff see nothing', async () => {
    const r = await asUser(db, inactiveId, (tx) => tx.query(`select * from public.products`));
    expect(r.rows).toHaveLength(0);
  });
});

describe('catalog integrity', () => {
  it('rejects a duplicate phone even when variant is empty', async () => {
    await asUser(db, adminId, async (tx) => {
      const b = await tx.query<{ brand_id: string }>(`select brand_id from public.products where id = $1`, [productId]);
      await expect(
        tx.query(`insert into public.products (brand_id, model, ram_gb, storage_gb, selling_price) values ($1, 'Galaxy M35', 8, 128, 1)`, [b.rows[0].brand_id]),
      ).rejects.toThrow(/duplicate key/);
    });
  });
});

describe('roles', () => {
  it('salesperson cannot promote themselves to admin', async () => {
    await asUser(db, salesId, (tx) => tx.query(`update public.profiles set role = 'admin' where id = $1`, [salesId]));
    const r = await db.query<{ role: string }>(`select role from public.profiles where id = $1`, [salesId]);
    expect(r.rows[0].role).toBe('salesperson');
  });

  it('salesperson sees only their own profile', async () => {
    const r = await asUser(db, salesId, (tx) => tx.query(`select id from public.profiles`));
    expect(r.rows).toEqual([{ id: salesId }]);
  });
});

describe('price audit', () => {
  it('logs selling price and cost changes and bumps price_updated_at', async () => {
    await asUser(db, adminId, async (tx) => {
      const before = await tx.query<{ price_updated_at: Date }>(`select price_updated_at from public.products where id = $1`, [productId]);
      await tx.query(`update public.products set selling_price = 19299 where id = $1`, [productId]);
      await tx.query(`update public.product_confidential set purchase_cost = 16900 where product_id = $1`, [productId]);
      const log = await tx.query<{ field: string }>(`select field from public.price_change_log where product_id = $1 order by id`, [productId]);
      expect(log.rows.map((l) => l.field)).toEqual(expect.arrayContaining(['selling_price', 'purchase_cost']));
      const after = await tx.query<{ price_updated_at: Date }>(`select price_updated_at from public.products where id = $1`, [productId]);
      expect(after.rows[0].price_updated_at.getTime()).toBeGreaterThanOrEqual(before.rows[0].price_updated_at.getTime());
      await tx.query(`update public.products set selling_price = 19499 where id = $1`, [productId]);
      await tx.query(`update public.product_confidential set purchase_cost = 17000 where product_id = $1`, [productId]);
    });
  });
});

describe('stock and sales RPCs', () => {
  it('salesperson cannot adjust stock', async () => {
    await asUser(db, salesId, async (tx) => {
      await expect(tx.query(`select public.adjust_stock($1, 5, 'purchase')`, [productId])).rejects.toThrow(/Only the admin/);
    });
  });

  it('admin adjusts stock and a movement is recorded; cannot go negative', async () => {
    await asUser(db, adminId, async (tx) => {
      const r = await tx.query<{ q: number }>(`select public.adjust_stock($1, 2, 'purchase', 'new lot') as q`, [productId]);
      expect(r.rows[0].q).toBe(5);
      await expect(tx.query(`select public.adjust_stock($1, -50, 'adjustment')`, [productId])).rejects.toThrow(/below zero/);
      const m = await tx.query(`select * from public.stock_movements where product_id = $1`, [productId]);
      expect(m.rows).toHaveLength(1);
    });
  });

  it('sale below the confidential minimum is rejected without revealing the minimum', async () => {
    await asUser(db, salesId, async (tx) => {
      const err = await tx.query(`select public.record_sale($1, 18000)`, [productId]).catch((e: Error) => e);
      expect(err).toBeInstanceOf(Error);
      expect((err as Error).message).toMatch(/below the authorised minimum/);
      expect((err as Error).message).not.toMatch(/18800/);
    });
  });

  it('valid sale decrements stock; salesperson sees own sale but never the cost', async () => {
    await asUser(db, salesId, async (tx) => {
      await tx.query(`select public.record_sale($1, 19499, 2)`, [productId]);
      const mine = await tx.query(`select * from public.sales`);
      expect(mine.rows).toHaveLength(1);
      expect(Object.keys(mine.rows[0] as object)).not.toContain('unit_cost');
      const p = await tx.query<{ stock_qty: number }>(`select stock_qty from public.products where id = $1`, [productId]);
      expect(p.rows[0].stock_qty).toBe(3);
      await expect(tx.query(`select public.record_sale($1, 19499, 10)`, [productId])).rejects.toThrow(/Not enough stock/);
    });
    const r = await asUser(db, adminId, (tx) => tx.query<{ profit: string }>(`select profit from public.sales_admin_view`));
    expect(r.rows[0].profit).toBe('4998.00');
  });

  it('salesperson cannot insert sales directly', async () => {
    await asUser(db, salesId, async (tx) => {
      await expect(
        tx.query(`insert into public.sales (product_id, salesperson_id, unit_price) values ($1, $2, 1)`, [productId, salesId]),
      ).rejects.toThrow(/permission denied/);
    });
  });
});

describe('seed', () => {
  it('applies cleanly and creates confidential rows, with no online prices', async () => {
    const { readFileSync } = await import('node:fs');
    const fresh = await createDb();
    await fresh.exec(readFileSync(new URL('../seed.sql', import.meta.url), 'utf8'));
    const p = await fresh.query<{ n: number }>(`select count(*)::int n from public.products`);
    const c = await fresh.query<{ n: number }>(`select count(*)::int n from public.product_confidential where purchase_cost is not null`);
    const o = await fresh.query<{ n: number }>(`select count(*)::int n from public.online_listings`);
    expect(p.rows[0].n).toBe(8);
    expect(c.rows[0].n).toBe(8);
    expect(o.rows[0].n).toBe(0);
  });
});
