import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, Checkbox, Heading, Inline, SectionMessage, Spinner, Stack, Text, TextArea, UserPicker,
} from '@forge/react';
import type { Settings } from '../lib/store';
import { call } from './parts';

const PACKS = [
  { value: 'us-health', label: 'US health and wellness (FDA, FTC)' },
  { value: 'us-finance', label: 'US financial promotions (SEC, FINRA, FDIC)' },
  { value: 'kr-health', label: 'Korean food, supplement and cosmetic ads (MFDS)' },
];

// One team phrase per line: phrase | high or check | note
function toLines(s: Settings): string {
  return s.custom.map((t) => [t.phrase, t.level, t.note ?? ''].join(' | ')).join('\n');
}
function fromLines(text: string) {
  return text
    .split('\n')
    .map((l) => l.split('|').map((x) => x.trim()))
    .filter((p) => p[0])
    .map(([phrase, level, note]) => ({ phrase, level: level === 'high' ? 'high' : 'check', note: note ?? '' }));
}

function App() {
  const [s, setS] = useState<Settings | null>(null);
  const [custom, setCustom] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    call<Settings>('settings.get').then((x) => {
      setS(x);
      setCustom(toLines(x));
    });
  }, []);
  if (!s) return <Spinner />;
  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="xsmall">Rule packs</Heading>
        {PACKS.map((p) => (
          <Checkbox
            key={p.value}
            label={p.label}
            isChecked={s.packs.includes(p.value as any)}
            onChange={() =>
              setS({ ...s, packs: s.packs.includes(p.value as any) ? s.packs.filter((x) => x !== p.value) : [...s.packs, p.value as any] })
            }
          />
        ))}
      </Stack>
      <Stack space="space.100">
        <Heading size="xsmall">Team phrases</Heading>
        <Text size="small">One per line: phrase | high or check | note shown to writers. Example: immunity shot | check | Legal asked us to avoid this product name.</Text>
        <TextArea defaultValue={custom} onChange={(e: any) => setCustom(e?.target?.value ?? '')} minimumRows={5} isMonospaced />
      </Stack>
      <Stack space="space.100">
        <Heading size="xsmall">Who can sign off</Heading>
        <UserPicker
          label="Reviewers (leave empty to let anyone sign off)"
          name="reviewers"
          isMulti
          defaultValue={s.reviewers}
          onChange={(v: any) => setS({ ...s, reviewers: (Array.isArray(v) ? v : v ? [v] : []).map((u: any) => u?.id ?? u).filter(Boolean) })}
        />
      </Stack>
      <Inline space="space.100" alignBlock="center">
        <Button
          appearance="primary"
          onClick={async () => {
            const res = await call<{ ok: boolean; error?: string }>('settings.save', { ...s, custom: fromLines(custom) });
            setSaved(res.ok ? 'Saved.' : res.error ?? 'Could not save.');
          }}
        >
          Save
        </Button>
        {saved && <Text>{saved}</Text>}
      </Inline>
      <SectionMessage appearance="information">
        <Text>Claim Check flags wording for review. It is not legal advice and does not replace your regulatory reviewer.</Text>
      </SectionMessage>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
