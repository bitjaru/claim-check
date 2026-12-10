// Reading Confluence pages and Jira issues through the product REST APIs.
import api, { route } from '@forge/api';
import { adfToText, confluencePageIds } from './adf';

export type As = 'app' | 'user';
const client = (as: As) => (as === 'user' ? api.asUser() : api.asApp());

export interface PageContent {
  id: string;
  title: string;
  version?: number;
  text: string; // title + body
  url?: string;
}

export interface IssueContent {
  key: string;
  title: string;
  text: string; // summary + description
  pageIds: string[]; // Confluence pages linked from the issue
}

export async function getPage(id: string, as: As): Promise<PageContent> {
  const r = await client(as).requestConfluence(route`/wiki/api/v2/pages/${id}?body-format=atlas_doc_format`, {
    headers: { Accept: 'application/json' },
  });
  if (!r.ok) throw new Error(`Confluence returned ${r.status} for page ${id}`);
  const j: any = await r.json();
  const { text } = adfToText(j?.body?.atlas_doc_format?.value);
  const base = j?._links?.base ?? '';
  return {
    id,
    title: j.title ?? `Page ${id}`,
    version: j?.version?.number,
    text: `${j.title ?? ''}\n${text}`.trim(),
    url: j?._links?.webui ? `${base}${j._links.webui}` : undefined,
  };
}

export async function getIssue(key: string, as: As): Promise<IssueContent> {
  const r = await client(as).requestJira(route`/rest/api/3/issue/${key}?fields=summary,description`, {
    headers: { Accept: 'application/json' },
  });
  if (!r.ok) throw new Error(`Jira returned ${r.status} for ${key}`);
  const j: any = await r.json();
  const summary: string = j?.fields?.summary ?? '';
  const { text, urls } = adfToText(j?.fields?.description);
  // Pages linked with "Link Confluence page" show up as remote links.
  try {
    const rl = await client(as).requestJira(route`/rest/api/3/issue/${key}/remotelink`, {
      headers: { Accept: 'application/json' },
    });
    if (rl.ok) {
      const links: any[] = await rl.json();
      for (const l of links) {
        if (l?.object?.url) urls.push(l.object.url);
        if (l?.globalId) urls.push(l.globalId);
      }
    }
  } catch {
    // remote links are optional
  }
  return { key, title: summary, text: `${summary}\n${text}`.trim(), pageIds: confluencePageIds(urls) };
}

// Accepts a page id or any Confluence page URL.
export function pageIdFrom(input: string | undefined): string | undefined {
  if (!input) return undefined;
  const s = String(input).trim();
  if (/^\d{3,}$/.test(s)) return s;
  return confluencePageIds([s])[0];
}
