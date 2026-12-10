// Text helpers: normalising, masking disclaimers, sentences, negation.

const QUOTES: Record<string, string> = {
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '–': '-',
  '—': '-',
  ' ': ' ',
};

// Lower-case and fold quotes while keeping every offset identical to the
// original, so a match in `work` maps straight back onto the user's text.
export function fold(text: string): string {
  let out = '';
  for (const ch of text) {
    const q = QUOTES[ch];
    const low = (q ?? ch).toLowerCase();
    out += low.length === ch.length ? low : ch; // keep length stable
  }
  return out;
}

// Standard disclaimers contain "treat, cure, or prevent". They must not
// trigger disease rules, and their presence matters for the doc rules.
const DISCLAIMERS: RegExp[] = [
  /these statements have not been evaluated by the (?:food and drug administration|fda)\.?/g,
  /(?:this|the|these) products? (?:is|are) not intended to diagnose,? treat,? cure,? (?:or|and)? ?(?:prevent|mitigate) any diseases?\.?/g,
  /not intended to (?:diagnose|treat|cure|prevent)[^.\n]{0,80}\.?/g,
  /질병의\s*예방\s*및\s*치료를\s*위한\s*의약품이\s*아닙니다\.?/g,
  /past performance (?:is|does) not (?:a )?(?:guarantee|indicat\w*)[^.\n]{0,80}\.?/g,
];

export function maskDisclaimers(work: string): { masked: string; found: boolean; foundDshea: boolean } {
  let masked = work;
  let found = false;
  let foundDshea = false;
  DISCLAIMERS.forEach((re, i) => {
    masked = masked.replace(re, (m) => {
      found = true;
      if (i <= 2) foundDshea = true;
      return ' '.repeat(m.length);
    });
  });
  return { masked, found, foundDshea };
}

export interface Span {
  start: number;
  end: number;
}

// Sentence spans: split on . ! ? and line breaks, keep offsets.
export function sentences(text: string): Span[] {
  const spans: Span[] = [];
  const re = /[^.!?\n。]+[.!?。]*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[0].trim()) spans.push({ start: m.index, end: m.index + m[0].length });
  }
  return spans;
}

export function sentenceAt(text: string, pos: number): Span {
  for (const s of sentences(text)) if (pos >= s.start && pos < s.end) return s;
  return { start: 0, end: text.length };
}

const NEG_EN = /\b(?:not|no|never|nor|without|doesn't|don't|isn't|aren't|won't|can't|cannot|didn't)\b[^.!?\n]{0,18}$/;
const NEG_KR = /^[^.!?\n]{0,12}(?:아닙니다|아니다|아님|않습니다|않아요|않음|없습니다)/;

// True when the words right before `start` negate it ("does not cure"),
// or (Korean) the words right after do ("치료제가 아닙니다").
export function negated(work: string, start: number, end: number): boolean {
  const before = work.slice(Math.max(0, start - 24), start);
  if (NEG_EN.test(before)) return true;
  const after = work.slice(end, end + 16);
  return NEG_KR.test(after);
}

export function wordsBetween(work: string, a: Span, b: Span): number {
  const lo = Math.min(a.end, b.end);
  const hi = Math.max(a.start, b.start);
  if (hi <= lo) return 0;
  const gap = work.slice(lo, hi).trim();
  return gap ? gap.split(/\s+/).length : 0;
}

export function charsBetween(a: Span, b: Span): number {
  const lo = Math.min(a.end, b.end);
  const hi = Math.max(a.start, b.start);
  return Math.max(0, hi - lo);
}

export function hangulRatio(text: string): number {
  const letters = text.match(/[\p{L}]/gu) ?? [];
  if (!letters.length) return 0;
  const hangul = letters.filter((c) => /[가-힣]/.test(c)).length;
  return hangul / letters.length;
}
