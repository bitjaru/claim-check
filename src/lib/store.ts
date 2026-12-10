// Forge KVS storage. With app.compatibility (Confluence required, Jira
// optional) both products share one installation, so Jira's validator can
// read what the Confluence side wrote.
import { kvs } from '@forge/kvs';
import type { CustomTerm, Pack, Product } from '../engine';

export interface Settings {
  packs: Pack[];
  custom: CustomTerm[];
  reviewers: string[]; // accountIds allowed to sign off; empty = anyone who can view
}

export interface SignOff {
  by: string;
  at: string;
  note: string;
  hash: string; // fingerprint of the text that was reviewed
  version?: number;
  high: number;
  check: number;
}

export interface CachedScan {
  hash: string;
  version?: number;
  title: string;
  high: number;
  check: number;
  at: string;
}

export const DEFAULT_SETTINGS: Settings = { packs: ['us-health', 'us-finance', 'kr-health'], custom: [], reviewers: [] };

export async function getSettings(): Promise<Settings> {
  const s = (await kvs.get<Settings>('settings')) ?? null;
  return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
}

export async function saveSettings(s: Settings): Promise<void> {
  await kvs.set('settings', s);
}

export async function getProduct(target: string): Promise<Product | 'auto'> {
  return (await kvs.get<Product>(`product:${target}`)) ?? 'auto';
}

export async function setProduct(target: string, product: Product | 'auto'): Promise<void> {
  if (product === 'auto') await kvs.delete(`product:${target}`);
  else await kvs.set(`product:${target}`, product);
}

export async function getSignOff(target: string): Promise<SignOff | null> {
  return (await kvs.get<SignOff>(`signoff:${target}`)) ?? null;
}

export async function getHistory(target: string): Promise<SignOff[]> {
  return (await kvs.get<SignOff[]>(`history:${target}`)) ?? [];
}

export async function addSignOff(target: string, rec: SignOff): Promise<void> {
  await kvs.set(`signoff:${target}`, rec);
  const history = await getHistory(target);
  await kvs.set(`history:${target}`, [rec, ...history].slice(0, 20));
}

export async function cacheScan(target: string, c: CachedScan): Promise<void> {
  await kvs.set(`scan:${target}`, c);
}

export async function getCachedScan(target: string): Promise<CachedScan | null> {
  return (await kvs.get<CachedScan>(`scan:${target}`)) ?? null;
}
