import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Heading, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Text, xcss } from '@forge/react';
import type { IssueReview } from '../lib/review';
import type { SignOff } from '../lib/store';
import { FlagList, Footnote, History, ProductPicker, SignOffForm, SignOffState, Summary, call } from './parts';

interface IssueData { review: IssueReview; history: SignOff[]; canSignOff: boolean }

const row = xcss({ paddingBlock: 'space.075' });

function App() {
  const [data, setData] = useState<IssueData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try {
      setData(await call<IssueData>('issue.get'));
      setError(null);
    } catch (e: any) {
      setError(String(e?.message ?? e));
    }
  };
  useEffect(() => {
    load();
  }, []);

  if (error) return <SectionMessage appearance="error" title="Could not check this issue"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Inline space="space.100" alignBlock="center"><Spinner /><Text>Checking this issue and linked pages…</Text></Inline>;
  const { review, history, canSignOff } = data;
  const issue = review.issue;
  return (
    <Stack space="space.200">
      {review.blocking ? (
        <SectionMessage appearance="error" title="Not ready to publish">
          <Text>High-risk claims need a fix or a reviewer sign-off before this issue can move to a publishing status.</Text>
        </SectionMessage>
      ) : (
        <SectionMessage appearance="success" title="Ready for publishing">
          <Text>No unresolved high-risk claims in this issue or its linked pages.</Text>
        </SectionMessage>
      )}

      {(review.pages.length > 0 || review.pageErrors.length > 0) && (
        <Stack space="space.050">
          <Heading size="xsmall">Linked Confluence pages</Heading>
          {review.pages.map((p) => (
            <Box key={p.id} xcss={row}>
              <Inline space="space.100" alignBlock="center" shouldWrap>
                {p.url ? <Link href={p.url} openNewTab>{p.title}</Link> : <Text>{p.title}</Text>}
                {p.signOffValid ? (
                  <Lozenge appearance="success">Signed off</Lozenge>
                ) : p.result.counts.high > 0 ? (
                  <Lozenge appearance="removed">{`${p.result.counts.high} to fix`}</Lozenge>
                ) : (
                  <Lozenge appearance="success">No high-risk claims</Lozenge>
                )}
                {p.result.counts.check > 0 && !p.signOffValid && <Lozenge appearance="moved">{`${p.result.counts.check} to check`}</Lozenge>}
              </Inline>
            </Box>
          ))}
          {review.pageErrors.map((p) => (
            <Text key={p.id} size="small">{`Page ${p.title ?? p.id}: could not be read (${p.error}).`}</Text>
          ))}
        </Stack>
      )}

      <Stack space="space.100">
        <Heading size="xsmall">This issue</Heading>
        <Summary result={issue.result} />
        <ProductPicker
          value={issue.productSetting}
          onChange={async (product) => {
            await call('setProduct', { product });
            await load();
          }}
        />
      </Stack>
      <SignOffState review={issue} />
      <FlagList result={issue.result} />
      {issue.result.flags.length > 0 && !issue.signOffValid && canSignOff && (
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
