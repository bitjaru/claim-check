// Atlassian Document Format -> plain text, plus every URL found on the way
// (link marks, inline/block cards). Used for Confluence pages and Jira
// descriptions alike.

export interface AdfNode {
  type: string;
  text?: string;
  attrs?: Record<string, any>;
  marks?: { type: string; attrs?: Record<string, any> }[];
  content?: AdfNode[];
}

const BLOCKS = new Set([
  'paragraph', 'heading', 'blockquote', 'codeBlock', 'panel', 'listItem', 'tableRow',
  'rule', 'expand', 'nestedExpand', 'layoutColumn', 'decisionItem', 'taskItem', 'mediaSingle',
]);

export function adfToText(doc: AdfNode | string | null | undefined): { text: string; urls: string[] } {
  const urls: string[] = [];
  let out = '';
  const walk = (n: AdfNode | undefined) => {
    if (!n) return;
    switch (n.type) {
      case 'text':
        out += n.text ?? '';
        for (const m of n.marks ?? []) if (m.type === 'link' && m.attrs?.href) urls.push(m.attrs.href);
        return;
      case 'hardBreak':
        out += '\n';
        return;
      case 'mention':
        out += n.attrs?.text ?? '';
        return;
      case 'emoji':
        out += n.attrs?.text ?? n.attrs?.shortName ?? '';
        return;
      case 'status':
        out += n.attrs?.text ?? '';
        return;
      case 'date':
        return;
      case 'inlineCard':
      case 'blockCard':
      case 'embedCard':
        if (n.attrs?.url) urls.push(n.attrs.url);
        return;
      case 'tableCell':
      case 'tableHeader':
        (n.content ?? []).forEach(walk);
        out += ' | ';
        return;
    }
    (n.content ?? []).forEach(walk);
    if (BLOCKS.has(n.type) && !out.endsWith('\n')) out += '\n';
  };
  let root: AdfNode | undefined;
  if (typeof doc === 'string') {
    try {
      root = JSON.parse(doc);
    } catch {
      return { text: doc, urls };
    }
  } else root = doc ?? undefined;
  walk(root);
  return { text: out.replace(/\n{3,}/g, '\n\n').trim(), urls };
}

// Confluence page ids from URLs (…/wiki/spaces/KEY/pages/123/Title, ?pageId=123)
// and from Jira remote-link global ids ("appId=…&pageId=123").
// Confluence short links (/wiki/x/CQAp) are the page id as little-endian
// bytes in URL-safe base64 with trailing zero bytes ("A") dropped.
export function tinyToPageId(t: string): string | null {
  if (!/^[A-Za-z0-9_-]{2,12}$/.test(t)) return null;
  let b64 = t.replace(/-/g, '/').replace(/_/g, '+');
  while (b64.length % 4) b64 += 'A';
  const buf = Buffer.from(b64, 'base64');
  let n = 0n;
  for (let i = buf.length - 1; i >= 0; i--) n = (n << 8n) | BigInt(buf[i]);
  return n > 0n ? n.toString() : null;
}

export function confluencePageIds(urls: string[]): string[] {
  const ids = new Set<string>();
  for (const u of urls) {
    const m = /\/pages\/(?:edit-v2\/|viewpage\.action\?pageId=)?(\d{3,})/.exec(u) ?? /[?&]pageId=(\d{3,})/.exec(u);
    if (m) {
      ids.add(m[1]);
      continue;
    }
    const t = /\/wiki\/x\/([A-Za-z0-9_-]+)/.exec(u);
    const id = t ? tinyToPageId(t[1]) : null;
    if (id) ids.add(id);
  }
  return [...ids];
}
