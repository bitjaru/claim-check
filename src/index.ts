import Resolver from '@forge/resolver';
import { scan } from './engine';
import type { Product } from './engine';
import { getPage, pageIdFrom } from './lib/content';
import { reviewIssue, reviewPage } from './lib/review';
import { blockMessage, docReport, issueReport, NOTE, scanReport } from './lib/report';
import { addSignOff, getCachedScan, getHistory, getSettings, getSignOff, saveSettings, setProduct, cacheScan, type Settings } from './lib/store';
import { textHash } from './lib/hash';

const PRODUCTS: (Product | 'auto')[] = ['auto', 'supplement', 'food', 'cosmetic', 'device', 'drug', 'finance', 'general'];

async function canSignOff(accountId: string | undefined): Promise<boolean> {
  if (!accountId) return false;
  const s = await getSettings();
  return s.reviewers.length === 0 || s.reviewers.includes(accountId);
}

// ---------- UI resolvers (ids always come from the trusted context) ----------
const ui = new Resolver();

ui.define('page.get', async ({ context }: any) => {
  const id = context.extension?.content?.id;
  const review = await reviewPage(String(id), 'user');
  return { review, history: await getHistory(review.target), canSignOff: await canSignOff(context.accountId) };
});

ui.define('issue.get', async ({ context }: any) => {
  const key = context.extension?.issue?.key;
  const review = await reviewIssue(String(key), 'user');
  return { review, history: await getHistory(`issue:${key}`), canSignOff: await canSignOff(context.accountId) };
});

ui.define('setProduct', async ({ payload, context }: any) => {
  const product = PRODUCTS.includes(payload?.product) ? payload.product : 'auto';
  const target = context.extension?.content?.id ? `page:${context.extension.content.id}` : `issue:${context.extension?.issue?.key}`;
  await setProduct(target, product);
  return { ok: true };
});

ui.define('signOff', async ({ payload, context }: any) => {
  const note = String(payload?.note ?? '').trim().slice(0, 500);
  if (note.length < 5) return { ok: false, error: 'Add a short note saying why these claims are acceptable.' };
  if (!(await canSignOff(context.accountId))) return { ok: false, error: 'Only the reviewers named in Claim check settings can sign off.' };
  const isPage = !!context.extension?.content?.id;
  const review = isPage
    ? await reviewPage(String(context.extension.content.id), 'user')
    : (await reviewIssue(String(context.extension?.issue?.key), 'user')).issue;
  await addSignOff(review.target, {
    by: context.accountId,
    at: new Date().toISOString(),
    note,
    hash: review.hash,
    version: review.version,
    high: review.result.counts.high,
    check: review.result.counts.check,
  });
  return { ok: true };
});

ui.define('settings.get', async () => getSettings());

ui.define('settings.save', async ({ payload, context }: any) => {
  if (context.moduleKey !== 'claim-check-settings') return { ok: false, error: 'Settings can only be changed from the settings page.' };
  const s: Settings = {
    packs: (payload?.packs ?? []).filter((p: string) => ['us-health', 'us-finance', 'kr-health'].includes(p)),
    custom: (payload?.custom ?? [])
      .filter((t: any) => t?.phrase && String(t.phrase).trim())
      .slice(0, 200)
      .map((t: any) => ({ phrase: String(t.phrase).slice(0, 120), level: t.level === 'high' ? 'high' : 'check', note: String(t.note ?? '').slice(0, 300) })),
    reviewers: (payload?.reviewers ?? []).map(String).slice(0, 50),
  };
  if (!s.packs.length) s.packs = ['us-health', 'us-finance', 'kr-health'];
  await saveSettings(s);
  return { ok: true };
});

ui.define('scanText', async ({ payload }: any) => {
  const s = await getSettings();
  return scan(String(payload?.text ?? '').slice(0, 20000), { product: payload?.product ?? 'auto', packs: s.packs, custom: s.custom });
});

export const resolver = ui.getDefinitions();

// ---------- Byline title: "Claims: 2 to fix" ----------
function bylineTitle(high: number, check: number, signedOff: boolean, note?: string) {
  if (high === 0 && check === 0) return { title: 'Claims: clear', tooltip: 'No risky claims found' };
  if (signedOff) return { title: 'Claims: signed off', tooltip: `Signed off: ${note ?? ''}`.slice(0, 120) };
  if (high > 0) return { title: `Claims: ${high} to fix`, tooltip: `${high} high-risk, ${check} to check` };
  return { title: `Claims: ${check} to check`, tooltip: 'Claims that need evidence or a reviewer' };
}

export async function bylineProps(payload: any) {
  try {
    const id = payload?.extension?.content?.id;
    if (!id) return {};
    // Cache first: the byline has a short time budget and a cold start plus a
    // page fetch can miss it. The page trigger and every panel open refresh
    // the cache.
    const target = `page:${id}`;
    const [cached, signOff] = await Promise.all([getCachedScan(target), getSignOff(target)]);
    if (cached) return bylineTitle(cached.high, cached.check, !!signOff && signOff.hash === cached.hash, signOff?.note);
    const r = await reviewPage(String(id), 'app');
    return bylineTitle(r.result.counts.high, r.result.counts.check, r.signOffValid, r.signOff?.note);
  } catch (e) {
    console.error('bylineProps failed', e);
    return {};
  }
}

// ---------- Jira workflow validator ----------
export async function validate(args: any) {
  const key = args?.issue?.key;
  try {
    const r = await reviewIssue(String(key), 'app');
    console.log(`validate ${key}: pages read ${r.pages.length}, fallbacks ${r.pageErrors.length}, blocking ${r.blocking}`);
    if (!r.blocking) return { result: true };
    return { result: false, errorMessage: blockMessage(r).slice(0, 1000) };
  } catch (e) {
    // Fail open on infrastructure errors so a REST outage doesn't freeze a
    // team's workflow; the reason is logged for admins.
    console.error(`validate ${key} failed`, e);
    return { result: true };
  }
}

// ---------- Confluence page events: keep a scan cache for Jira ----------
export async function pageEvent(event: any) {
  const id = event?.content?.id;
  if (!id) return;
  try {
    await reviewPage(String(id), 'app');
  } catch (e) {
    console.error(`pageEvent ${id} failed`, e);
  }
}

// ---------- Rovo actions / MCP tools ----------
export async function actionScanCopy(payload: any) {
  const text = String(payload?.text ?? '').slice(0, 20000);
  if (!text.trim()) return { error: 'No copy was given. Ask the user to paste the text to check.' };
  const product = PRODUCTS.includes(payload?.product) ? payload.product : 'auto';
  const s = await getSettings();
  return scanReport(scan(text, { product, packs: s.packs, custom: s.custom }));
}

export async function actionScanPage(payload: any) {
  const id = pageIdFrom(payload?.page) ?? payload?.context?.confluence?.contentId;
  if (!id) return { error: 'No page given. Ask the user for the page URL, or to open the page and ask again.' };
  try {
    return docReport(await reviewPage(String(id), 'user'));
  } catch (e: any) {
    return { error: `Could not read page ${id}: ${e?.message ?? e}. The user may not have access to it.`, note: NOTE };
  }
}

export async function actionScanIssue(payload: any) {
  const key = String(payload?.issueKey ?? payload?.context?.jira?.issueKey ?? '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(key)) return { error: 'No issue key given. Ask the user for the issue key, e.g. MKT-12.' };
  try {
    return issueReport(await reviewIssue(key, 'user'));
  } catch (e: any) {
    return { error: `Could not read ${key}: ${e?.message ?? e}. The user may not have access to it.`, note: NOTE };
  }
}

// Exported for tests.
export const _internal = { getPage, textHash, cacheScan };
