import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Heading, Inline, SectionMessage, Spinner, Stack, Text } from '@forge/react';
import type { DocReview } from '../lib/review';
import type { SignOff } from '../lib/store';
import { FlagList, Footnote, History, ProductPicker, SignOffForm, SignOffState, Summary, call } from './parts';

interface PageData { review: DocReview; history: SignOff[]; canSignOff: boolean }

function App() {
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try {
      setData(await call<PageData>('page.get'));
      setError(null);
    } catch (e: any) {
      setError(String(e?.message ?? e));
    }
  };
  useEffect(() => {
    load();
  }, []);

  if (error) return <SectionMessage appearance="error" title="Could not check this page"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Inline space="space.100" alignBlock="center"><Spinner /><Text>Checking this page…</Text></Inline>;
  const { review, history, canSignOff } = data;
  const r = review.result;
  return (
    <Stack space="space.200">
      <Stack space="space.100">
        <Heading size="small">Claim check</Heading>
        <Summary result={r} />
        <ProductPicker
          value={review.productSetting}
          onChange={async (product) => {
            await call('setProduct', { product });
            await load();
          }}
        />
      </Stack>
      <SignOffState review={review} />
      <FlagList result={r} />
      {r.flags.length > 0 && !review.signOffValid && canSignOff && (
        <SignOffForm
          onSubmit={async (note) => {
            const res = await call<{ ok: boolean; error?: string }>('signOff', { note });
            if (res.ok) await load();
            return res.ok ? null : res.error ?? 'Sign-off failed.';
          }}
        />
      )}
      <History items={history} />
      <Footnote />
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
