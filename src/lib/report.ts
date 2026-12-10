// What Rovo (and MCP clients) receive from the actions: compact, factual,
// and explicit that this is a review aid, not a legal decision.
import type { ScanResult } from '../engine';
import type { DocReview, IssueReview } from './review';

export const NOTE =
  'Claim Check flags wording for review and cites the rule behind each flag. It does not decide whether copy is legal; a qualified reviewer does.';

const PRODUCT_LABEL: Record<string, string> = {
  supplement: 'dietary supplement',
  food: 'food',
  cosmetic: 'cosmetic',
  device: 'medical device',
  drug: 'OTC drug',
  finance: 'financial product',
  general: 'general (all rule packs)',
};

export function productLine(r: ScanResult): string {
  const label = PRODUCT_LABEL[r.product] ?? r.product;
  if (r.productSource === 'guessed') return `${label} (guessed from "${r.productHint}")`;
  if (r.productSource === 'given') return `${label} (set by the team)`;
  return label;
}

export function flagsForAgent(r: ScanResult) {
  return r.flags.map((f) => ({
    level: f.level === 'high' ? 'HIGH: change before publishing' : 'CHECK: needs evidence or a reviewer',
    issue: f.title,
    phrase: f.quote,
    sentence: f.sentence,
    why: f.why,
    rewriteDirection: f.fix,
    sources: f.cite.map((c) => `${c.label} (${c.url})`),
  }));
}

export function scanReport(r: ScanResult) {
  return {
    summary: `${r.counts.high} high, ${r.counts.check} to check. Reviewed as: ${productLine(r)}.`,
    flags: flagsForAgent(r),
    note: NOTE,
  };
}

export function docReport(d: DocReview) {
  return {
    document: `${d.kind === 'page' ? 'Confluence page' : 'Jira issue'} "${d.title}"${d.version ? ` (version ${d.version})` : ''}`,
    url: d.url,
    ...scanReport(d.result),
    signOff: d.signOff
      ? d.signOffValid
        ? `Signed off on ${d.signOff.at.slice(0, 10)}: "${d.signOff.note}". The text has not changed since.`
        : `Signed off on ${d.signOff.at.slice(0, 10)}, but the text changed afterwards, so it needs a new review.`
      : 'No sign-off yet.',
    readyToPublish: !d.blocking,
  };
}

export function issueReport(r: IssueReview) {
  return {
    issue: docReport(r.issue),
    linkedPages: r.pages.map(docReport),
    unreadablePages: r.pageErrors.map((p) => ({ id: p.id, title: p.title, lastKnownHigh: p.high })),
    canMoveToPublish: !r.blocking,
    note: NOTE,
  };
}

// Short text for the Jira validator. Linked pages show title and count only,
// so a transition error never leaks page text to someone who can't see it.
export function blockMessage(r: IssueReview): string {
  const parts: string[] = [];
  if (r.issue.blocking) {
    const q = r.issue.result.flags.filter((f) => f.level === 'high').slice(0, 3).map((f) => `"${f.quote}" (${f.title})`);
    parts.push(`this issue: ${q.join(', ')}`);
  }
  for (const p of r.pages.filter((x) => x.blocking)) parts.push(`page "${p.title}": ${p.result.counts.high} high-risk claim(s)`);
  for (const p of r.pageErrors.filter((x) => x.blocking)) parts.push(`page "${p.title ?? p.id}": ${p.high} high-risk claim(s)`);
  return `Claim check: not ready to publish. Fix or sign off ${parts.join('; ')}. Open the Claim check panel to review.`;
}
