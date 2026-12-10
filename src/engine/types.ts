// Shared types for the claim rule engine. No Forge imports here, so the
// engine runs the same in Forge functions, tests and the CLI.

export type Product =
  | 'supplement' // dietary supplement / 건강기능식품
  | 'food' // conventional food / 일반식품
  | 'cosmetic'
  | 'device' // medical device
  | 'drug' // OTC drug / 의약외품
  | 'finance'
  | 'general'; // unknown: every pack runs

export type Level = 'high' | 'check';
export type Pack = 'us-health' | 'us-finance' | 'kr-health';

export interface Citation {
  label: string;
  url: string;
}

export interface Flag {
  rule: string;
  pack: Pack;
  level: Level;
  title: string;
  quote: string; // the matched words, from the original text
  start: number; // offsets into the original text
  end: number;
  sentence: string;
  why: string;
  fix: string;
  cite: Citation[];
}

export interface ScanOptions {
  product?: Product | 'auto';
  packs?: Pack[];
  custom?: CustomTerm[];
}

export interface CustomTerm {
  phrase: string;
  level: Level;
  note?: string;
}

export interface ScanResult {
  product: Product;
  productSource: 'given' | 'guessed' | 'default';
  productHint?: string; // the word the guess came from
  packs: Pack[];
  flags: Flag[];
  counts: { high: number; check: number };
  disclaimerFound: boolean;
  engine: string;
}

// Context handed to every rule.
export interface Ctx {
  original: string;
  work: string; // lower-cased, disclaimers masked, same length as original
  product: Product;
  disclaimerFound: boolean;
}

interface RuleBase {
  id: string;
  pack: Pack;
  title: string;
  why: string;
  fix: string;
  cite: Citation[];
  // Level per product. A missing key falls back to `level`; null = rule off.
  level: Level;
  levelFor?: Partial<Record<Product, Level | null>>;
  products?: Product[]; // only these products (general always included)
}

// A phrase rule fires on any regex match.
export interface PhraseRule extends RuleBase {
  kind: 'phrase';
  patterns: RegExp[];
  negatable?: boolean; // "not FDA approved" should not fire
  unless?: RegExp; // checked on the sentence; a hit cancels the flag
}

// A near rule fires when `a` and `b` occur close together in one sentence.
export interface NearRule extends RuleBase {
  kind: 'near';
  a: RegExp;
  b: RegExp;
  maxGap: number; // words between a and b (unit = 'words') or chars ('chars')
  unit: 'words' | 'chars';
  order: 'a-b' | 'b-a' | 'any';
  negatable?: boolean;
  unless?: RegExp;
}

// A doc rule looks at the whole text (e.g. a required disclaimer is missing).
export interface DocRule extends RuleBase {
  kind: 'doc';
  test: (ctx: Ctx) => { start: number; end: number } | null;
}

export type Rule = PhraseRule | NearRule | DocRule;
