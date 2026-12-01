/**
 * Online price provider abstraction.
 *
 * Each provider wraps ONE legitimate, terms-compliant data source. No provider
 * scrapes websites. Adding a source = implementing PriceProvider and
 * registering it in `buildProviders()`.
 *
 * Status semantics (the Edge Function relies on these):
 *   ok             → price is a verified current price from the source.
 *   unavailable    → the source says the item isn't sold / not found.
 *   error          → the call failed; the caller KEEPS the last verified price.
 *   not_configured → credentials missing; the caller does NOT touch the row
 *                    (so admin-entered manual prices survive).
 */
import { matchListingTitle, type VariantSpec } from './matching.ts';

export type Platform = 'amazon' | 'flipkart';
export type Source = 'manual' | 'amazon_creators_api' | 'flipkart_affiliate_api';

export interface ListingInput extends VariantSpec {
  platform: Platform;
  external_id: string | null;
  url: string | null;
}

export type PriceResult =
  | { status: 'ok'; price: number; url?: string | null; title?: string | null }
  | { status: 'unavailable' | 'error' | 'not_configured'; message: string };

export interface PriceProvider {
  readonly platform: Platform;
  readonly source: Source;
  isConfigured(): boolean;
  fetchPrice(listing: ListingInput): Promise<PriceResult>;
}

type Env = { get(key: string): string | undefined };

/**
 * Flipkart Affiliate API (https://affiliate.flipkart.com/api-docs/).
 * Requires an approved Flipkart Affiliate account: set FLIPKART_AFFILIATE_ID
 * and FLIPKART_AFFILIATE_TOKEN as Edge Function secrets. Uses the product-id
 * (FSN) lookup. Verify the response fields against the current API reference
 * when enabling — the parser is defensive and reports 'error' (never a guess)
 * if the shape differs.
 */
export class FlipkartAffiliateProvider implements PriceProvider {
  readonly platform = 'flipkart' as const;
  readonly source = 'flipkart_affiliate_api' as const;
  constructor(
    private env: Env,
    private fetchImpl: typeof fetch = fetch,
  ) {}

  isConfigured() {
    return !!(this.env.get('FLIPKART_AFFILIATE_ID') && this.env.get('FLIPKART_AFFILIATE_TOKEN'));
  }

  async fetchPrice(l: ListingInput): Promise<PriceResult> {
    if (!this.isConfigured()) return { status: 'not_configured', message: 'Flipkart Affiliate API credentials not set' };
    if (!l.external_id) return { status: 'error', message: 'No Flipkart product id (FSN) linked' };
    const url = `https://affiliate-api.flipkart.net/affiliate/1.0/product.json?id=${encodeURIComponent(l.external_id)}`;
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        headers: {
          'Fk-Affiliate-Id': this.env.get('FLIPKART_AFFILIATE_ID')!,
          'Fk-Affiliate-Token': this.env.get('FLIPKART_AFFILIATE_TOKEN')!,
          Accept: 'application/json',
        },
      });
    } catch (e) {
      return { status: 'error', message: `Network error: ${(e as Error).message}` };
    }
    if (res.status === 404 || res.status === 410) return { status: 'unavailable', message: 'Not found on Flipkart' };
    if (!res.ok) return { status: 'error', message: `Flipkart API HTTP ${res.status}` };

    // deno-lint-ignore no-explicit-any
    const body: any = await res.json().catch(() => null);
    const info = body?.productBaseInfoV1;
    if (!info) return { status: 'error', message: 'Unexpected Flipkart API response' };
    if (info.inStock === false) return { status: 'unavailable', message: 'Out of stock on Flipkart' };
    const amount = Number(info.flipkartSpecialPrice?.amount ?? info.flipkartSellingPrice?.amount);
    if (!Number.isFinite(amount) || amount <= 0) return { status: 'error', message: 'No price in Flipkart API response' };

    const match = matchListingTitle(info.title, l);
    if (!match.ok) return { status: 'error', message: match.reason! };
    return { status: 'ok', price: amount, url: info.productUrl ?? l.url, title: info.title };
  }
}

/**
 * Amazon India via the Amazon Associates **Creators API** — the successor to
 * PA-API 5, which Amazon has deprecated. Requires an Associates account in good
 * standing and Creators API OAuth credentials from Associates Central.
 *
 * Not wired up yet: the request/response contract must be implemented from
 * Amazon's current Creators API documentation once credentials exist. Until
 * then this provider reports 'not_configured' and the admin's manually verified
 * Amazon prices are used. It never guesses a price.
 */
export class AmazonCreatorsProvider implements PriceProvider {
  readonly platform = 'amazon' as const;
  readonly source = 'amazon_creators_api' as const;
  constructor(private env: Env) {}

  isConfigured() {
    return false; // flip to a credentials check once fetchPrice is implemented
  }

  fetchPrice(_l: ListingInput): Promise<PriceResult> {
    const hasCreds = !!(this.env.get('AMAZON_CREATORS_CLIENT_ID') && this.env.get('AMAZON_CREATORS_CLIENT_SECRET'));
    return Promise.resolve({
      status: 'not_configured',
      message: hasCreds ? 'Amazon Creators API integration not implemented yet' : 'Amazon Creators API credentials not set',
    });
  }
}

export function buildProviders(env: Env, fetchImpl: typeof fetch = fetch): Record<Platform, PriceProvider> {
  return {
    amazon: new AmazonCreatorsProvider(env),
    flipkart: new FlipkartAffiliateProvider(env, fetchImpl),
  };
}
