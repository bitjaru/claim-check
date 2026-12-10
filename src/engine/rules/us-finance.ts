// US financial promotion claims: SEC Marketing Rule (investment advisers),
// FINRA Rule 2210 (broker-dealers), FDIC Part 328 (misusing FDIC insurance).

import type { Citation, Rule } from '../types';

const CITE: Record<string, Citation> = {
  secMarketing: {
    label: 'SEC Marketing Rule, 17 CFR 275.206(4)-1',
    url: 'https://www.ecfr.gov/current/title-17/chapter-II/part-275/section-275.206(4)-1',
  },
  finra2210: {
    label: 'FINRA Rule 2210(d)(1): communications with the public',
    url: 'https://www.finra.org/rules-guidance/rulebooks/finra-rules/2210',
  },
  fdic328: {
    label: 'FDIC 12 CFR Part 328, Subpart B: misrepresenting FDIC insurance',
    url: 'https://www.ecfr.gov/current/title-12/chapter-III/subchapter-B/part-328/subpart-B',
  },
};

const FIN = ['finance'] as const;

export const usFinanceRules: Rule[] = [
  {
    kind: 'phrase',
    id: 'fin.guaranteed-return',
    pack: 'us-finance',
    title: 'Guaranteed return',
    level: 'high',
    products: [...FIN],
    patterns: [
      /\bguarantee(?:d|s)?\s+(?:a\s+|an\s+)?(?:\d+(?:\.\d+)?%\s+)?(?:annual\s+|monthly\s+|weekly\s+)?(?:returns?|profits?|income|gains|yields?|payouts?|growth|apy)\b/g,
      /\b(?:returns?|profits?|income|gains|yields?|payouts?)\s+(?:are\s+|is\s+)?(?:100%\s+)?guaranteed\b/g,
    ],
    negatable: true,
    why: 'Investment returns cannot be promised. Both the SEC Marketing Rule and FINRA 2210 bar promissory or misleading statements about returns.',
    fix: 'Remove the guarantee. Show historical results with the period, fees and the risk of loss.',
    cite: [CITE.secMarketing, CITE.finra2210],
  },
  {
    kind: 'phrase',
    id: 'fin.no-risk',
    pack: 'us-finance',
    title: 'No-risk claim',
    level: 'high',
    products: [...FIN],
    patterns: [
      /\b(?:risk[- ]free|zero[- ]risk|no[- ]risk|without (?:any )?risk)\b/g,
      /\b(?:can'?t|cannot|never|won'?t)\s+lose(?: money)?\b/g,
      /\bprincipal (?:is )?(?:fully )?protected\b/g,
      /\bnothing to lose\b/g,
      /\b(?:we will|we'll|guarantee to) (?:return|repay|refund) (?:your|the|all) (?:principal|investment|capital)\b/g,
    ],
    why: 'Every investment can lose value. Saying otherwise omits a material risk.',
    fix: 'State the main risks plainly, including possible loss of principal.',
    cite: [CITE.finra2210, CITE.secMarketing],
  },
  {
    kind: 'phrase',
    id: 'fin.exaggerated',
    pack: 'us-finance',
    title: 'Exaggerated return',
    level: 'check',
    products: [...FIN],
    patterns: [
      /\b(?:double|triple|10x|100x)\s+your\s+(?:money|investment|savings|portfolio|capital)\b/g,
      /\b\d+(?:\.\d+)?%\s+(?:per\s+|a\s+|each\s+|every\s+)?(?:day|daily|week|weekly|month|monthly)\s+(?:returns?|profits?|roi|yield|interest|gains)\b/g,
      /\bget rich (?:quick|fast)\b/g,
      /\b(?:profits?|returns?|earnings) (?:starts? )?(?:accumulat\w*|compound\w*|grow\w*) daily\b|\bdaily (?:profits?|returns?|payouts?)\b/g,
      /\b(?:beats?|outperforms?) the market every (?:year|month|time)\b/g,
    ],
    why: 'Very high or effortless returns are a classic investor red flag and read as exaggerated or unwarranted under FINRA 2210.',
    fix: 'Use actual, net performance over standard periods (1, 5, 10 years) with the risks.',
    cite: [CITE.finra2210],
  },
  {
    kind: 'doc',
    id: 'fin.performance-no-context',
    pack: 'us-finance',
    title: 'Performance without context',
    level: 'check',
    products: [...FIN],
    test: (ctx) => {
      if (ctx.disclaimerFound) return null;
      const m = /\b(?:returned|returns? of|gained|grew|up)\s+\d+(?:\.\d+)?%/.exec(ctx.work);
      return m ? { start: m.index, end: m.index + m[0].length } : null;
    },
    why: 'Performance figures need context: the period, whether fees are taken out, and that past results do not predict future ones.',
    fix: 'Add the time period, net-of-fees figure and "Past performance does not guarantee future results."',
    cite: [CITE.secMarketing],
  },
  {
    kind: 'phrase',
    id: 'fin.endorsement-insurance',
    pack: 'us-finance',
    title: 'Insurance or endorsement claim',
    level: 'check',
    products: [...FIN],
    patterns: [/\b(?:fdic[- ]insured|insured by (?:the )?fdic|sipc[- ]insured|insured by (?:the )?sipc)\b/g, /\bendorsed by\b/g],
    negatable: true,
    why: 'FDIC insurance covers bank deposits only, and endorsements must be real and disclosed. Both are frequent in investment fraud cases.',
    fix: 'Name the insured bank and what is covered, or remove it. Keep proof of any endorsement.',
    cite: [CITE.fdic328, CITE.secMarketing],
  },
  {
    kind: 'near',
    id: 'fin.fdic-crypto',
    pack: 'us-finance',
    title: 'FDIC insurance and crypto',
    level: 'high',
    products: [...FIN],
    a: /\bfdic(?:[- ]insured| insurance| protected)?\b/g,
    b: /\b(?:crypto(?:currency|currencies)?|bitcoin|tokens?|coins?|stablecoins?|nfts?|defi)\b/g,
    maxGap: 12,
    unit: 'words',
    order: 'any',
    negatable: true,
    why: 'FDIC insurance never covers crypto assets. Implying it does is a misrepresentation under 12 CFR Part 328.',
    fix: 'Say clearly that crypto holdings are not FDIC insured.',
    cite: [CITE.fdic328],
  },
];
