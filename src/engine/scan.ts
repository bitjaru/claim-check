// The scanner: runs every rule pack over a text and returns flags with
// offsets into the original text. Deterministic, no network, no LLM.

import type { Ctx, CustomTerm, Flag, Level, Pack, Product, Rule, ScanOptions, ScanResult } from './types';
import { charsBetween, fold, maskDisclaimers, negated, sentenceAt, wordsBetween } from './text';
import { usHealthRules } from './rules/us-health';
import { usFinanceRules } from './rules/us-finance';
import { krHealthRules } from './rules/kr-health';

export const ENGINE_VERSION = 'claim-check-rules 0.1.0';

export const ALL_RULES: Rule[] = [...usHealthRules, ...usFinanceRules, ...krHealthRules];
export const ALL_PACKS: Pack[] = ['us-health', 'us-finance', 'kr-health'];

const GUESS: { product: Product; re: RegExp }[] = [
  { product: 'finance', re: /\b(?:invest(?:ment|ing|ors?)?|portfolio|returns?|apy|crypto(?:currency)?|bitcoin|stocks?|etfs?|dividends?|trading|brokerage)\b|투자|수익률|코인/ },
  { product: 'supplement', re: /\b(?:dietary supplements?|supplements?|capsules?|softgels?|gummies|gummy|chews|lozenges?|tablets?|multivitamins?|probiotics?|servings? size)\b|건강기능식품|영양제|캡슐/ },
  { product: 'cosmetic', re: /\b(?:serum|moisturi[sz]er|lotion|cleanser|shampoo|conditioner|toner|skin ?care|face cream|eye cream|night cream|cream|lipstick|foundation|sunscreen)\b|화장품|세럼|앰플|크림|로션|샴푸|토너|에센스/ },
  { product: 'food', re: /\b(?:snack|beverage|drink|tea|coffee|smoothie|protein bar|cereal|juice|recipe)\b|음료|식품|주스|차\b/ },
];

export function guessProduct(work: string): { product: Product; hint?: string } {
  for (const g of GUESS) {
    const m = g.re.exec(work);
    if (m) return { product: g.product, hint: m[0] };
  }
  return { product: 'general' };
}

function levelFor(rule: Rule, product: Product): Level | null {
  if (rule.products && product !== 'general' && !rule.products.includes(product)) return null;
  if (rule.levelFor && product in rule.levelFor) return rule.levelFor[product] ?? null;
  return rule.level;
}

function makeFlag(rule: Rule, level: Level, ctx: Ctx, start: number, end: number): Flag {
  const s = sentenceAt(ctx.original, start);
  return {
    rule: rule.id,
    pack: rule.pack,
    level,
    title: rule.title,
    quote: ctx.original.slice(start, end),
    start,
    end,
    sentence: ctx.original.slice(s.start, s.end).trim(),
    why: rule.why,
    fix: rule.fix,
    cite: rule.cite,
  };
}

function matches(re: RegExp, text: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m: RegExpExecArray | null;
  while ((m = g.exec(text))) {
    if (m[0].length === 0) {
      g.lastIndex++;
      continue;
    }
    out.push({ start: m.index, end: m.index + m[0].length });
  }
  return out;
}

function sentenceText(ctx: Ctx, pos: number): string {
  const s = sentenceAt(ctx.work, pos);
  return ctx.work.slice(s.start, s.end);
}

function runRule(rule: Rule, level: Level, ctx: Ctx): Flag[] {
  const flags: Flag[] = [];
  if (rule.kind === 'phrase') {
    for (const re of rule.patterns) {
      for (const m of matches(re, ctx.work)) {
        if (rule.negatable && negated(ctx.work, m.start, m.end)) continue;
        if (rule.unless && rule.unless.test(sentenceText(ctx, m.start))) continue;
        flags.push(makeFlag(rule, level, ctx, m.start, m.end));
      }
    }
  } else if (rule.kind === 'near') {
    const as = matches(rule.a, ctx.work);
    if (!as.length) return flags;
    const bs = matches(rule.b, ctx.work);
    for (const a of as) {
      const sa = sentenceAt(ctx.work, a.start);
      for (const b of bs) {
        if (b.start < sa.start || b.end > sa.end) continue; // same sentence only
        if (a.start < b.end && b.start < a.end) continue; // overlapping
        if (rule.order === 'a-b' && b.start < a.end) continue;
        if (rule.order === 'b-a' && a.start < b.end) continue;
        const gap = rule.unit === 'words' ? wordsBetween(ctx.work, a, b) : charsBetween(a, b);
        if (gap > rule.maxGap) continue;
        const start = Math.min(a.start, b.start);
        const end = Math.max(a.end, b.end);
        if (rule.negatable && negated(ctx.work, start, end)) continue;
        if (rule.unless && rule.unless.test(sentenceText(ctx, start))) continue;
        flags.push(makeFlag(rule, level, ctx, start, end));
        break;
      }
    }
  } else {
    const hit = rule.test(ctx);
    if (hit) flags.push(makeFlag(rule, level, ctx, hit.start, hit.end));
  }
  return flags;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function customFlags(terms: CustomTerm[], ctx: Ctx): Flag[] {
  const out: Flag[] = [];
  for (const t of terms) {
    const phrase = fold(t.phrase.trim());
    if (!phrase) continue;
    const re = new RegExp(escapeRe(phrase), 'g');
    for (const m of matches(re, ctx.work)) {
      const s = sentenceAt(ctx.original, m.start);
      out.push({
        rule: 'custom',
        pack: 'us-health',
        level: t.level,
        title: 'Team rule',
        quote: ctx.original.slice(m.start, m.end),
        start: m.start,
        end: m.end,
        sentence: ctx.original.slice(s.start, s.end).trim(),
        why: t.note || 'Your team added this phrase to its review list.',
        fix: 'Follow your team\'s guidance for this phrase.',
        cite: [],
      });
    }
  }
  return out;
}

// Keep one flag per overlapping span: the higher level wins, then the
// longer quote, then the earlier rule.
function dedupe(flags: Flag[]): Flag[] {
  const rank = (f: Flag) => (f.level === 'high' ? 2 : 1);
  const sorted = [...flags].sort(
    (x, y) => rank(y) - rank(x) || y.end - y.start - (x.end - x.start) || x.start - y.start,
  );
  const kept: Flag[] = [];
  for (const f of sorted) {
    if (kept.some((k) => k.start < f.end && f.start < k.end)) continue;
    kept.push(f);
  }
  return kept.sort((a, b) => a.start - b.start);
}

export function scan(text: string, opts: ScanOptions = {}): ScanResult {
  const original = text ?? '';
  const folded = fold(original);
  const { masked, found } = maskDisclaimers(folded);
  let product: Product = 'general';
  let productSource: ScanResult['productSource'] = 'default';
  let productHint: string | undefined;
  if (opts.product && opts.product !== 'auto') {
    product = opts.product;
    productSource = 'given';
  } else {
    const g = guessProduct(masked);
    if (g.product !== 'general') {
      product = g.product;
      productSource = 'guessed';
      productHint = g.hint;
    }
  }
  const packs = opts.packs?.length ? opts.packs : ALL_PACKS;
  const ctx: Ctx = { original, work: masked, product, disclaimerFound: found };
  let flags: Flag[] = [];
  for (const rule of ALL_RULES) {
    if (!packs.includes(rule.pack)) continue;
    const level = levelFor(rule, product);
    if (!level) continue;
    flags.push(...runRule(rule, level, ctx));
  }
  if (opts.custom?.length) flags.push(...customFlags(opts.custom, ctx));
  flags = dedupe(flags);
  return {
    product,
    productSource,
    productHint,
    packs,
    flags,
    counts: {
      high: flags.filter((f) => f.level === 'high').length,
      check: flags.filter((f) => f.level === 'check').length,
    },
    disclaimerFound: found,
    engine: ENGINE_VERSION,
  };
}
