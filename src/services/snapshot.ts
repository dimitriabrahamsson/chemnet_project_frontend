// Static copies of the chart pages' API answers, served from this site's CDN
// (public/snapshot/, written by the backend's `manage.py export_snapshot`).
// Every visitor gets the same answers for the Data Charts and Funding Table
// pages, so reading them as files shows the charts at once instead of after a
// round trip to the Django server (which can take minutes after a reload).
// When a file is missing the callers ask the API as before (snapshotOrApi in
// services/api.ts).

/** 32-bit FNV-1a of the UTF-8 bytes, as 8 hex digits (same as export_snapshot.py). */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** File name for an API path such as "funding-hierarchy/?category=company&top_n=20" (unencoded, no leading slash). */
export function snapshotKey(path: string): string {
  const slug = path
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return `${slug}-${fnv1a(path)}`;
}

/** The saved answer for `path`, or null when there is none. */
export async function fromSnapshot<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`/snapshot/${snapshotKey(path)}.json`);
    if (!response.ok) return null;
    const json = (await response.json()) as T & { success?: boolean };
    return json && json.success !== false ? json : null;
  } catch {
    return null;
  }
}
