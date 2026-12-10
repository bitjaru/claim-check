// One place that turns content + settings + sign-offs into a review state.
import { scan } from '../engine';
import type { Product, ScanResult } from '../engine';
import { textHash } from './hash';
import { getIssue, getPage, type As } from './content';
import { cacheScan, getCachedScan, getProduct, getSettings, getSignOff, type SignOff } from './store';

export interface DocReview {
  target: string; // "page:123" | "issue:MKT-1"
  kind: 'page' | 'issue';
  id: string;
  title: string;
  version?: number;
  url?: string;
  productSetting: Product | 'auto';
  result: ScanResult;
  hash: string;
  signOff: SignOff | null;
  signOffValid: boolean; // signed off and the text has not changed since
  blocking: boolean; // high flags and no valid sign-off
}

async function build(kind: 'page' | 'issue', id: string, title: string, text: string, extra: Partial<DocReview> = {}): Promise<DocReview> {
  const target = `${kind}:${id}`;
  const [settings, productSetting, signOff] = await Promise.all([getSettings(), getProduct(target), getSignOff(target)]);
  const result = scan(text, { product: productSetting, packs: settings.packs, custom: settings.custom });
  const hash = textHash(text);
  const signOffValid = !!signOff && signOff.hash === hash;
  return {
    target,
    kind,
    id,
    title,
    productSetting,
    result,
    hash,
    signOff,
    signOffValid,
    blocking: result.counts.high > 0 && !signOffValid,
    ...extra,
  };
}

export async function reviewPage(id: string, as: As): Promise<DocReview> {
  const p = await getPage(id, as);
  const r = await build('page', id, p.title, p.text, { version: p.version, url: p.url });
  await cacheScan(r.target, { hash: r.hash, version: p.version, title: p.title, high: r.result.counts.high, check: r.result.counts.check, at: new Date().toISOString() });
  return r;
}

export interface IssueReview {
  issue: DocReview;
  pages: DocReview[];
  pageErrors: { id: string; title?: string; high: number; blocking: boolean; error: string }[];
  blocking: boolean;
}

export async function reviewIssue(key: string, as: As): Promise<IssueReview> {
  const i = await getIssue(key, as);
  const issue = await build('issue', key, i.title, i.text);
  const pages: DocReview[] = [];
  const pageErrors: IssueReview['pageErrors'] = [];
  for (const id of i.pageIds.slice(0, 10)) {
    try {
      pages.push(await reviewPage(id, as));
    } catch (e: any) {
      // Fall back to the last scan the Confluence side stored.
      console.warn(`reviewIssue ${key}: reading page ${id} as ${as} failed: ${String(e?.message ?? e).slice(0, 300)}`);
      const cached = await getCachedScan(`page:${id}`);
      const signOff = await getSignOff(`page:${id}`);
      const signedOff = !!cached && !!signOff && signOff.hash === cached.hash;
      pageErrors.push({
        id,
        title: cached?.title,
        high: cached?.high ?? 0,
        blocking: !!cached && cached.high > 0 && !signedOff,
        error: String(e?.message ?? e),
      });
    }
  }
  const blocking = issue.blocking || pages.some((p) => p.blocking) || pageErrors.some((p) => p.blocking);
  return { issue, pages, pageErrors, blocking };
}
