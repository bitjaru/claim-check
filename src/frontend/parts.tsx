import React, { useState } from 'react';
import {
  Box, Button, Heading, Inline, Link, Lozenge, SectionMessage, Select, Stack, Strong, Text, TextArea, User, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import type { Flag, ScanResult } from '../engine';
import type { DocReview } from '../lib/review';
import type { SignOff } from '../lib/store';

// invoke() may return the value itself or { body, metadata }.
export async function call<T>(key: string, payload?: Record<string, any>): Promise<T> {
  const r: any = await invoke(key, payload);
  return (r && typeof r === 'object' && 'body' in r && 'metadata' in r ? r.body : r) as T;
}

export const PRODUCT_OPTIONS = [
  { label: 'Guess from the text', value: 'auto' },
  { label: 'Dietary supplement', value: 'supplement' },
  { label: 'Food or drink', value: 'food' },
  { label: 'Cosmetic', value: 'cosmetic' },
  { label: 'Medical device', value: 'device' },
  { label: 'OTC drug', value: 'drug' },
  { label: 'Financial product', value: 'finance' },
  { label: 'Not sure (run every rule)', value: 'general' },
];

const PRODUCT_NAME: Record<string, string> = {
  supplement: 'dietary supplement', food: 'food or drink', cosmetic: 'cosmetic', device: 'medical device',
  drug: 'OTC drug', finance: 'financial product', general: 'every rule',
};

const card = xcss({
  padding: 'space.150',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.200',
});

export function Summary({ result }: { result: ScanResult }) {
  const { high, check } = result.counts;
  return (
    <Inline space="space.100" alignBlock="center" shouldWrap>
      {high > 0 && <Lozenge appearance="removed" isBold>{`${high} to fix`}</Lozenge>}
      {check > 0 && <Lozenge appearance="moved" isBold>{`${check} to check`}</Lozenge>}
      {high === 0 && check === 0 && <Lozenge appearance="success" isBold>No flags</Lozenge>}
      <Text size="small" color="color.text.subtle">
        {`Rules for: ${PRODUCT_NAME[result.product] ?? result.product}${result.productSource === 'guessed' ? ` (guessed from "${result.productHint}")` : ''}`}
      </Text>
    </Inline>
  );
}

export function ProductPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Box xcss={xcss({ maxWidth: '280px' })}>
      <Select
        appearance="subtle"
        spacing="compact"
        options={PRODUCT_OPTIONS}
        value={PRODUCT_OPTIONS.find((o) => o.value === value) ?? PRODUCT_OPTIONS[0]}
        onChange={(o: any) => onChange(o?.value ?? 'auto')}
      />
    </Box>
  );
}

// The sentence with the flagged words in bold.
function Quote({ flag }: { flag: Flag }) {
  const i = flag.sentence.toLowerCase().indexOf(flag.quote.toLowerCase());
  if (i < 0) return <Text>{`“${flag.quote}”`}</Text>;
  return (
    <Text>
      {'“'}
      {flag.sentence.slice(0, i)}
      <Strong>{flag.sentence.slice(i, i + flag.quote.length)}</Strong>
      {flag.sentence.slice(i + flag.quote.length)}
      {'”'}
    </Text>
  );
}

export function FlagCard({ flag }: { flag: Flag }) {
  return (
    <Box xcss={card}>
      <Stack space="space.075">
        <Inline space="space.100" alignBlock="center">
          <Lozenge appearance={flag.level === 'high' ? 'removed' : 'moved'}>{flag.level === 'high' ? 'Fix' : 'Check'}</Lozenge>
          <Strong>{flag.title}</Strong>
        </Inline>
        <Quote flag={flag} />
        <Text size="small">{flag.why}</Text>
        <Text size="small">
          <Strong>Try: </Strong>
          {flag.fix}
        </Text>
        <Inline space="space.150" shouldWrap>
          {flag.cite.map((c) => (
            <Link key={c.url + c.label} href={c.url} openNewTab>
              {c.label}
            </Link>
          ))}
        </Inline>
      </Stack>
    </Box>
  );
}

export function FlagList({ result }: { result: ScanResult }) {
  if (!result.flags.length) return <Text>No risky claims found in this text.</Text>;
  const ordered = [...result.flags].sort((a, b) => (a.level === b.level ? a.start - b.start : a.level === 'high' ? -1 : 1));
  return (
    <Stack space="space.100">
      {ordered.map((f) => (
        <FlagCard key={`${f.rule}-${f.start}`} flag={f} />
      ))}
    </Stack>
  );
}

export function SignOffState({ review }: { review: DocReview }) {
  const s = review.signOff;
  if (!s) return null;
  if (review.signOffValid)
    return (
      <SectionMessage appearance="success" title="Signed off">
        <Inline space="space.050" alignBlock="center" shouldWrap>
          <User accountId={s.by} />
          <Text>{`on ${s.at.slice(0, 10)}: ${s.note}`}</Text>
        </Inline>
      </SectionMessage>
    );
  return (
    <SectionMessage appearance="warning" title="Changed since sign-off">
      <Text>{`Signed off on ${s.at.slice(0, 10)}, but the text has changed. It needs a new review.`}</Text>
    </SectionMessage>
  );
}

export function SignOffForm({ onSubmit, disabled }: { onSubmit: (note: string) => Promise<string | null>; disabled?: boolean }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Stack space="space.100">
      <Heading size="xsmall">Reviewer sign-off</Heading>
      <Text size="small">Sign off when the remaining flags are acceptable, for example because the evidence is on file. Any later edit clears the sign-off.</Text>
      <TextArea
        placeholder="Why these claims are OK (e.g. 'Sleep study on file, see legal folder')"
        // Uncontrolled: a controlled value round-trips through the bridge and
        // drops keystrokes when typing fast.
        onChange={(e: any) => setNote(e?.target?.value ?? '')}
        minimumRows={2}
      />
      {error && <Text color="color.text.danger">{error}</Text>}
      <Inline>
        <Button
          appearance="primary"
          isDisabled={disabled || busy || note.trim().length < 5}
          onClick={async () => {
            setBusy(true);
            setError(await onSubmit(note));
            setBusy(false);
          }}
        >
          Sign off this version
        </Button>
      </Inline>
    </Stack>
  );
}

export function History({ items }: { items: SignOff[] }) {
  if (!items.length) return null;
  return (
    <Stack space="space.075">
      <Heading size="xxsmall">Sign-off history</Heading>
      {items.slice(0, 5).map((h) => (
        <Inline key={h.at} space="space.050" alignBlock="center" shouldWrap>
          <User accountId={h.by} />
          <Text size="small">{`${h.at.slice(0, 16).replace('T', ' ')} · ${h.high} high, ${h.check} check · ${h.note}`}</Text>
        </Inline>
      ))}
    </Stack>
  );
}

export function Footnote() {
  return (
    <Text size="small" color="color.text.subtlest">
      Claim Check flags wording for review and cites the rule behind each flag. It is not legal advice; a qualified reviewer decides.
    </Text>
  );
}
