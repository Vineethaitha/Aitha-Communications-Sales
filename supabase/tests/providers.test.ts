import { describe, expect, it } from 'vitest';
import { capacitiesInTitle, matchListingTitle } from '../functions/_shared/matching';
import { AmazonCreatorsProvider, FlipkartAffiliateProvider, type ListingInput } from '../functions/_shared/providers';

const spec = { brand: 'Samsung', model: 'Galaxy M35 5G', ram_gb: 8, storage_gb: 128 };

describe('matchListingTitle', () => {
  it('accepts the right variant', () => {
    expect(matchListingTitle('SAMSUNG Galaxy M35 5G (Moonlight Blue, 128 GB) (8 GB RAM)', spec).ok).toBe(true);
  });
  it('rejects wrong storage or RAM variant', () => {
    expect(matchListingTitle('SAMSUNG Galaxy M35 5G (Blue, 256 GB) (8 GB RAM)', spec)).toMatchObject({ ok: false });
    expect(matchListingTitle('SAMSUNG Galaxy M35 5G (Blue, 128 GB) (6 GB RAM)', spec)).toMatchObject({ ok: false });
  });
  it('rejects a different model or brand', () => {
    expect(matchListingTitle('SAMSUNG Galaxy M15 5G (128 GB) (8 GB RAM)', spec).ok).toBe(false);
    expect(matchListingTitle('Redmi Note 13 5G (128 GB) (8 GB RAM)', spec).ok).toBe(false);
  });
  it('parses TB', () => expect(capacitiesInTitle('iPhone 16 Pro 1 TB')).toEqual([1024]));
});

const env = (vars: Record<string, string>) => ({ get: (k: string) => vars[k] });
const listing: ListingInput = { platform: 'flipkart', external_id: 'MOBGZ123', url: null, ...spec };
const creds = env({ FLIPKART_AFFILIATE_ID: 'id', FLIPKART_AFFILIATE_TOKEN: 'tok' });
const respond = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('FlipkartAffiliateProvider', () => {
  it('is not configured without credentials and never returns a price', async () => {
    const p = new FlipkartAffiliateProvider(env({}));
    expect(p.isConfigured()).toBe(false);
    expect((await p.fetchPrice(listing)).status).toBe('not_configured');
  });

  it('parses a valid response', async () => {
    const p = new FlipkartAffiliateProvider(
      creds,
      respond(200, { productBaseInfoV1: { title: 'SAMSUNG Galaxy M35 5G (Blue, 128 GB) (8 GB RAM)', inStock: true, flipkartSpecialPrice: { amount: 19999 }, productUrl: 'https://www.flipkart.com/x' } }),
    );
    expect(await p.fetchPrice(listing)).toEqual({ status: 'ok', price: 19999, url: 'https://www.flipkart.com/x', title: 'SAMSUNG Galaxy M35 5G (Blue, 128 GB) (8 GB RAM)' });
  });

  it('variant mismatch is an error, not a price', async () => {
    const p = new FlipkartAffiliateProvider(creds, respond(200, { productBaseInfoV1: { title: 'SAMSUNG Galaxy M35 5G (Blue, 256 GB) (8 GB RAM)', flipkartSpecialPrice: { amount: 21999 } } }));
    expect((await p.fetchPrice(listing)).status).toBe('error');
  });

  it('unexpected shape / HTTP errors / 404 handled without fabricating', async () => {
    expect((await new FlipkartAffiliateProvider(creds, respond(200, { foo: 1 })).fetchPrice(listing)).status).toBe('error');
    expect((await new FlipkartAffiliateProvider(creds, respond(500, {})).fetchPrice(listing)).status).toBe('error');
    expect((await new FlipkartAffiliateProvider(creds, respond(404, {})).fetchPrice(listing)).status).toBe('unavailable');
    expect((await new FlipkartAffiliateProvider(creds, respond(200, { productBaseInfoV1: { inStock: false } })).fetchPrice(listing)).status).toBe('unavailable');
  });

  it('requires a linked FSN', async () => {
    expect((await new FlipkartAffiliateProvider(creds).fetchPrice({ ...listing, external_id: null })).status).toBe('error');
  });
});

describe('AmazonCreatorsProvider', () => {
  it('reports not_configured until implemented', async () => {
    const p = new AmazonCreatorsProvider(env({ AMAZON_CREATORS_CLIENT_ID: 'x', AMAZON_CREATORS_CLIENT_SECRET: 'y' }));
    expect(p.isConfigured()).toBe(false);
    expect(await p.fetchPrice({ ...listing, platform: 'amazon' })).toMatchObject({ status: 'not_configured' });
  });
});
