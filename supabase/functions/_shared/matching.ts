/**
 * Product-matching safeguards for online listings. Dependency-free so it runs
 * in Deno (Edge Functions) and is unit-tested by Vitest (supabase/tests).
 *
 * The primary match is the exact platform product id (ASIN / FSN) that the
 * admin links per product+variant. This is a second check that the listing
 * returned by the API is really the same RAM/storage variant — a common
 * mismatch where one listing page covers several variants.
 */
export interface VariantSpec {
  brand: string;
  model: string;
  ram_gb: number;
  storage_gb: number;
}

export interface MatchResult {
  ok: boolean;
  reason?: string;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim();

/** All "<n> GB" / "<n>GB" / "<n> TB" values mentioned in a title, in GB. */
export function capacitiesInTitle(title: string): number[] {
  const out: number[] = [];
  const re = /(\d{1,4})\s*(gb|tb)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(title))) out.push(Number(m[1]) * (m[2].toLowerCase() === 'tb' ? 1024 : 1));
  return out;
}

export function matchListingTitle(title: string | null | undefined, spec: VariantSpec): MatchResult {
  if (!title) return { ok: true }; // nothing to contradict the id match
  const t = norm(title);
  if (!t.includes(norm(spec.brand))) return { ok: false, reason: `Listing title does not mention brand “${spec.brand}”` };
  const modelTokens = norm(spec.model).split(' ').filter((x) => x.length > 1);
  const missing = modelTokens.filter((tok) => !t.includes(tok));
  if (missing.length > 0) return { ok: false, reason: `Listing title does not match model (missing: ${missing.join(', ')})` };
  const caps = capacitiesInTitle(title);
  if (caps.length > 0) {
    if (!caps.includes(spec.storage_gb)) return { ok: false, reason: `Listing is not the ${spec.storage_gb}GB storage variant` };
    if (!caps.includes(spec.ram_gb) && spec.ram_gb !== spec.storage_gb) return { ok: false, reason: `Listing is not the ${spec.ram_gb}GB RAM variant` };
  }
  return { ok: true };
}
