import type { IndustryGroup } from '@/services/api';

/**
 * The four ways a study can be tied to industry. Industry funding keeps the
 * corporate brick red; industry authorship is a lighter shade of the same
 * hue, and both together the darkest, so the warm colours always mean
 * industry and the grey means no tie found.
 */
export const INDUSTRY_GROUPS: Array<{ key: IndustryGroup; label: string; short: string; color: string }> = [
  { key: 'both', label: 'Industry funder and industry-affiliated author', short: 'Both', color: '#7A2E22' },
  { key: 'funded', label: 'Industry funder only', short: 'Industry funder', color: '#C8553D' },
  { key: 'authored', label: 'Industry-affiliated author only', short: 'Industry author', color: '#EBA37F' },
  { key: 'neither', label: 'Neither found', short: 'Neither', color: '#DDD8CE' },
];

export const INDUSTRY_METHODS_HREF = '/methods/industry-affiliations';
