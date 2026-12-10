// Scores the rule engine on labeled corpora.
// usage: tsx scripts/eval.ts [kr|us] [--show]
import { readFileSync, existsSync } from 'node:fs';
import { scan } from '../src/engine';
import type { Product } from '../src/engine';

const KR_MAP: Record<string, Product> = {
  일반식품: 'food',
  건강기능식품: 'supplement',
  화장품: 'cosmetic',
  의료기기: 'device',
  의약외품: 'drug',
};

interface Item { id: string; text: string; product: Product; bad: boolean; kind?: string }

function load(which: string): Item[] {
  if (which === 'kr') {
    const kp = new URL('../research/kr-corpus.json', import.meta.url);
    // The Korean set mixes regulator quotes with copy from other sources, so it
    // is not published. The US set is all public-domain US government text.
    if (!existsSync(kp)) throw new Error('research/kr-corpus.json is not included in the public repo');
    const d = JSON.parse(readFileSync(kp, 'utf8'));
    return d.items.map((x: any) => ({ id: x.id, text: x.copy, product: KR_MAP[x.category] ?? 'general', bad: x.label === 'violation', kind: x.type }));
  }
  const p = new URL('../research/us-corpus.json', import.meta.url);
  if (!existsSync(p)) throw new Error('no us corpus yet');
  const d = JSON.parse(readFileSync(p, 'utf8'));
  return d.items.map((x: any) => ({ id: x.id, text: x.text, product: x.product, bad: x.label === 'flag', kind: x.kind }));
}

import { textHash } from '../src/lib/hash';
const which = process.argv[2] ?? 'kr';
const show = process.argv.includes('--show');
// --split dev|test: a fixed half of the corpus by id hash. Tune rules on dev
// only; score test once at the end.
const splitArg = process.argv.includes('--split') ? process.argv[process.argv.indexOf('--split') + 1] : null;
const inDev = (id: string) => parseInt(textHash(id).slice(0, 8), 16) % 2 === 0;
const items = load(which).filter((it) => !splitArg || (splitArg === 'dev' ? inDev(it.id) : !inDev(it.id)));
let tp = 0, fp = 0, fn = 0, tn = 0, checkOnBad = 0, checkOnOk = 0;
for (const it of items) {
  const r = scan(it.text, { product: it.product });
  const high = r.counts.high > 0;
  const any = high || r.counts.check > 0;
  if (it.bad && high) tp++;
  else if (it.bad && !high) { fn++; if (any) checkOnBad++; }
  else if (!it.bad && high) fp++;
  else { tn++; if (any) checkOnOk++; }
  const mark = it.bad ? (high ? 'TP' : any ? 'fn~' : 'FN') : high ? 'FP' : any ? 'tn~' : 'TN';
  if (show || mark === 'FP' || mark === 'FN' || mark === 'fn~')
    console.log(mark.padEnd(4), it.id, it.product.padEnd(10), (it.kind ?? '').padEnd(14), it.text.slice(0, 70), '|', r.flags.map((f) => `${f.level}:${f.rule}:"${f.quote}"`).join(' '));
}
const prec = tp / Math.max(1, tp + fp);
const rec = tp / Math.max(1, tp + fn);
console.log(`\n${which}${splitArg ? ' [' + splitArg + ']' : ''}: n=${items.length} bad=${tp + fn} ok=${fp + tn}`);
console.log(`high flags: precision ${(prec * 100).toFixed(1)}%  recall ${(rec * 100).toFixed(1)}%  (TP ${tp} FP ${fp} FN ${fn} TN ${tn})`);
console.log(`bad items caught at "check" only: ${checkOnBad}; ok items with a "check": ${checkOnOk}`);
console.log(`bad items with any flag: ${(((tp + checkOnBad) / Math.max(1, tp + fn)) * 100).toFixed(1)}%`);
