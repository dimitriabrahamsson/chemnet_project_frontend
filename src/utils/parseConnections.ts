import { CATEGORY_COLORS } from '@/constants/categories';

export interface ConnectionItem {
  name: string;
  /** Funder category (Government, Company, ...) when the API gives one. */
  category?: string;
  count: number;
  /** Studies tied to industry, by how (from the explore API). */
  ties?: { both: number; funded: number; authored: number };
}

const ITEM_PATTERN = /^(.*?)(?:\s*\[([^\]]+)\])?\s*\((\d+)\)\s*$/;

/** Parse API connection strings such as "shell [Company] (3)" or "atrazine (12)". */
export function parseConnectionItems(values: unknown): ConnectionItem[] {
  if (!Array.isArray(values)) return [];
  const items: ConnectionItem[] = [];
  values.forEach((value) => {
    const text = String(value ?? '').trim();
    if (!text) return;
    const match = text.match(ITEM_PATTERN);
    if (!match) {
      items.push({ name: text, count: 1 });
      return;
    }
    const [, rawName, rawCategory, rawCount] = match;
    const isFunderCategory = rawCategory !== undefined && rawCategory in CATEGORY_COLORS;
    const name = isFunderCategory || rawCategory === undefined ? rawName.trim() : `${rawName.trim()} [${rawCategory}]`;
    if (!name) return; // e.g. " (24)": an author with no affiliation of their own
    if (isFunderCategory && name.toLowerCase() === 'not found') return;
    items.push({ name, category: isFunderCategory ? rawCategory : undefined, count: Number(rawCount) });
  });
  return items.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const ACRONYMS = new Set(['nsf', 'epa', 'nih', 'niehs', 'nserc', 'doe', 'usda', 'noaa', 'nasa', 'darpa', 'arpa-e', 'nsfc', 'dfg', 'erc', 'eu', 'uk', 'us', 'usa', 'u.s.', 'cdc', 'fda', 'usgs', 'nist', 'onr', 'afosr', 'serdp', 'estcp', 'daad', 'jsps', 'nrf', 'kaist', 'mit', 'ucla', 'pfas', 'pfoa', 'pfos', 'dna', 'rna']);

/** Title-case a lower-case name from the data for display ("u.s. epa" stays readable). */
export function displayName(name: string): string {
  if (name !== name.toLowerCase()) return name;
  const small = new Set(['of', 'and', 'for', 'the', 'in', 'on', 'at', 'de', 'des', 'du', 'la', 'le', 'und', 'für']);
  return name
    .split(' ')
    .map((word, index) => {
      const bare = word.replace(/[(),:;]/g, '');
      if (ACRONYMS.has(bare) || /^([a-z]\.){2,}$/.test(bare)) return word.toUpperCase();
      if (index > 0 && small.has(word)) return word;
      return word.replace(/(^|[-(/"\u201c])([a-z\u00e0-\u00ff])/g, (_, pre: string, ch: string) => pre + ch.toUpperCase());
    })
    .join(' ');
}
