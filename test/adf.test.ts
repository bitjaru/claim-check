import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adfToText, confluencePageIds } from '../src/lib/adf';

test('adf to text keeps paragraphs and collects links', () => {
  const doc = {
    type: 'doc',
    content: [
      { type: 'heading', content: [{ type: 'text', text: 'Sleep gummies' }] },
      { type: 'paragraph', content: [
        { type: 'text', text: 'Cures insomnia. ' },
        { type: 'text', text: 'Copy doc', marks: [{ type: 'link', attrs: { href: 'https://x.atlassian.net/wiki/spaces/MKT/pages/98306/Landing' } }] },
      ] },
      { type: 'paragraph', content: [{ type: 'inlineCard', attrs: { url: 'https://x.atlassian.net/wiki/pages/viewpage.action?pageId=123456' } }] },
    ],
  };
  const r = adfToText(doc);
  assert.equal(r.text.split('\n')[0], 'Sleep gummies');
  assert.ok(r.text.includes('Cures insomnia.'));
  assert.deepEqual(confluencePageIds(r.urls), ['98306', '123456']);
  assert.deepEqual(confluencePageIds(['appId=abc&pageId=7654321']), ['7654321']);
});

test('adf accepts a JSON string', () => {
  assert.equal(adfToText(JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hi' }] }] })).text, 'hi');
});

test('confluencePageIds decodes short links', () => {
  assert.deepEqual(
    confluencePageIds(['https://x.atlassian.net/wiki/x/CQAp', 'https://x.atlassian.net/wiki/pages/viewpage.action?pageId=1966090']),
    ['2686985', '1966090'],
  );
});
