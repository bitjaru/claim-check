import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from '../src/engine';

const rules = (text: string, product?: any) => scan(text, { product }).flags.map((f) => `${f.level}:${f.rule}`);
const has = (text: string, rule: string, product?: any) => rules(text, product).some((r) => r.endsWith(':' + rule));
const highs = (text: string, product?: any) => scan(text, { product }).counts.high;

test('disease claims on supplements', () => {
  assert.ok(has('Our gummies cure insomnia in a week.', 'us.disease-claim', 'supplement'));
  assert.ok(has('Helps prevent heart disease naturally', 'us.disease-claim', 'supplement'));
  assert.ok(has('A natural arthritis remedy', 'us.disease-claim', 'supplement'));
  assert.ok(has('Powerful anticancer compounds', 'us.disease-claim', 'supplement'));
  assert.ok(has('Kills viruses and protects you against the flu', 'us.disease-claim', 'supplement'));
});

test('disclaimer text and negation do not fire', () => {
  const t = 'Supports restful sleep.* *These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure, or prevent any disease.';
  assert.equal(highs(t, 'supplement'), 0);
  assert.equal(highs('This tea does not cure the common cold.', 'food'), 0);
  assert.equal(highs('For occasional sleeplessness and everyday stress.', 'supplement'), 0);
});

test('structure/function vs biomarker claims', () => {
  assert.ok(has('Lowers cholesterol in 30 days', 'us.biomarker-claim', 'supplement'));
  assert.equal(highs('Helps maintain cholesterol levels already within a normal range.*', 'supplement'), 0);
});

test('missing FDA disclaimer is a check, present disclaimer clears it', () => {
  assert.ok(has('Supports healthy immune function every day.', 'us.missing-disclaimer', 'supplement'));
  assert.ok(!has('Supports healthy immune function.* *These statements have not been evaluated by the FDA.', 'us.missing-disclaimer', 'supplement'));
});

test('FDA approved, drug comparisons, safety', () => {
  assert.ok(has('FDA-approved formula', 'us.fda-approved', 'supplement'));
  assert.ok(!has('This product is not FDA approved.', 'us.fda-approved', 'supplement'));
  assert.ok(has("Nature's Ozempic for your metabolism", 'us.drug-substitute', 'supplement'));
  assert.ok(has('Ditch your blood pressure meds', 'us.drug-substitute', 'supplement'));
  assert.ok(has('100% safe with no side effects', 'us.absolute-safety', 'supplement'));
  assert.ok(!has('Start your risk-free trial today', 'us.absolute-safety', 'supplement'));
});

test('weight loss: FTC gut check', () => {
  assert.ok(has('Lose 30 pounds in 30 days', 'us.weight-loss-rate', 'supplement'));
  assert.ok(!has('Lose 4 pounds in 4 weeks', 'us.weight-loss-rate', 'supplement'));
  assert.ok(has('Lose weight without diet or exercise', 'us.weight-loss-effortless', 'supplement'));
  assert.ok(has('Blocks fat absorption', 'us.fat-blocker', 'supplement'));
});

test('cosmetic drug claims only for cosmetics', () => {
  assert.ok(has('Regrows hair in 8 weeks', 'us.cosmetic-drug-claim', 'cosmetic'));
  assert.ok(has('Boosts collagen production', 'us.cosmetic-drug-claim', 'cosmetic'));
  assert.ok(!has('Supports healthy hair growth', 'us.cosmetic-drug-claim', 'supplement'));
  assert.equal(highs('Reduces the look of fine lines and makes hair look fuller.', 'cosmetic'), 0);
});

test('finance', () => {
  assert.ok(has('Guaranteed 12% annual returns', 'fin.guaranteed-return', 'finance'));
  assert.ok(has('A risk-free way to grow your savings', 'fin.no-risk', 'finance'));
  assert.ok(has('Your crypto is FDIC insured', 'fin.fdic-crypto', 'finance'));
  assert.ok(has('Our fund returned 34% last year', 'fin.performance-no-context', 'finance'));
  assert.ok(!has('Our fund returned 34% last year. Past performance does not guarantee future results.', 'fin.performance-no-context', 'finance'));
});

test('korean: same words, different product', () => {
  assert.ok(highs('체지방 감소에 도움을 줄 수 있음', 'food') > 0);
  assert.equal(highs('체지방 감소에 도움을 줄 수 있음', 'supplement'), 0);
  assert.equal(highs('질병의 예방 및 치료를 위한 의약품이 아닙니다.', 'supplement'), 0);
});

test('offsets point into the original text', () => {
  const t = 'Hello. Our “miracle” serum REGROWS hair!';
  for (const f of scan(t, { product: 'cosmetic' }).flags) assert.equal(t.slice(f.start, f.end), f.quote);
});

test('product guess', () => {
  assert.equal(scan('Sleep gummies, 30 servings').product, 'supplement');
  assert.equal(scan('Night cream with peptides').product, 'cosmetic');
  assert.equal(scan('Guaranteed returns for investors').product, 'finance');
});

test('custom team terms', () => {
  const r = scan('Try our immunity shot', { custom: [{ phrase: 'immunity shot', level: 'check', note: 'Legal asked us to avoid this name.' }] });
  assert.equal(r.flags[0].rule, 'custom');
});
