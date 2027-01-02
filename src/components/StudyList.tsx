'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import {
  studyListApi,
  type ExploreKind,
  type StudyListItem,
  type StudyListResponse,
  type StudySort,
  type StudyTieFilter,
} from '@/services/api';
import { CATEGORY_COLORS } from '@/constants/categories';
import { INDUSTRY_GROUPS } from '@/constants/industryGroups';

const PAGE = 50;
const fmt = (n: number) => n.toLocaleString('en-US');

const TIE_FILTERS: Array<{ key: StudyTieFilter; label: string }> = [
  { key: 'all', label: 'All studies' },
  { key: 'any', label: 'Any industry tie' },
  { key: 'funded', label: 'Industry funder' },
  { key: 'authored', label: 'Industry-affiliated author' },
  { key: 'both', label: 'Both' },
  { key: 'none', label: 'No industry tie found' },
];

const SORTS: Array<{ key: StudySort; label: string }> = [
  { key: 'newest', label: 'Newest first' },
  { key: 'oldest', label: 'Oldest first' },
  { key: 'title', label: 'Title A to Z' },
];

const groupColor = (tie: string) => INDUSTRY_GROUPS.find((g) => g.key === tie)?.color ?? '#DDD8CE';

function StudyRow({ study }: { study: StudyListItem }) {
  const tied = study.tie !== 'neither';
  return (
    <li className="border-b border-gray-100 py-3 last:border-0">
      <div className="flex items-start gap-3">
        <span className="w-10 shrink-0 pt-0.5 font-mono text-sm text-gray-500">{study.year ?? ''}</span>
        <div className="min-w-0 flex-1">
          <div className="text-sm text-gray-900">
            {study.link ? (
              <a href={study.link} target="_blank" rel="noopener noreferrer"
                className="underline decoration-gray-300 underline-offset-2 hover:decoration-accent">
                {study.title}
                <ExternalLink size={12} aria-hidden="true" className="ml-1 inline" />
              </a>
            ) : study.title}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
            {study.journal && <span className="italic">{study.journal}</span>}
            {study.doi && <span className="font-mono break-all">doi:{study.doi}</span>}
            <span className="inline-flex items-center gap-1.5 text-gray-700">
              <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: groupColor(study.tie) }} />
              {study.tie_label}
            </span>
          </div>
          {tied && (
            <ul className="mt-1 space-y-0.5 text-xs text-gray-700">
              {study.industry_funders.length > 0 && (
                <li><span className="text-gray-500">Industry funder{study.industry_funders.length > 1 ? 's' : ''}:</span> {study.industry_funders.join('; ')}</li>
              )}
              {study.organisations.length > 0 && (
                <li className="flex flex-wrap items-center gap-x-1">
                  <span className="text-gray-500">Author affiliation{study.organisations.length > 1 ? 's' : ''}:</span>
                  {study.organisations.map((org, index) => (
                    <span key={org.name} className="inline-flex items-center gap-1">
                      <span aria-hidden className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[org.type] }} />
                      {org.name}{index < study.organisations.length - 1 ? ';' : ''}
                    </span>
                  ))}
                  {study.authors_with_industry.length > 0 && (
                    <span className="text-gray-500">({study.authors_with_industry.join('; ')})</span>
                  )}
                </li>
              )}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * The studies behind one search result, with DOI links and industry ties,
 * filterable and downloadable as CSV: a reading list of papers to review.
 */
export default function StudyList({
  kind, name, inchikey, person, yearFrom, yearTo, industryOnly,
}: {
  kind: ExploreKind;
  name: string;
  inchikey?: string;
  person?: number;
  yearFrom?: number;
  yearTo?: number;
  /** The search's "only studies tied to industry" filter: start on "Any industry tie". */
  industryOnly?: boolean;
}) {
  // Open on the studies with an industry tie; fall back to all studies when there are none.
  const [ties, setTiesState] = useState<StudyTieFilter>('any');
  const chosen = useRef(false);
  const setTies = (value: StudyTieFilter) => {
    chosen.current = true;
    setTiesState(value);
  };
  const [sort, setSort] = useState<StudySort>('newest');
  const [data, setData] = useState<StudyListResponse | null>(null);
  const [studies, setStudies] = useState<StudyListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);

  // A new search (or the search's industry filter) starts again on "Any industry tie".
  useEffect(() => {
    chosen.current = false;
    setTiesState('any');
  }, [kind, name, inchikey, person, industryOnly]);

  const query = { kind, name, inchikey, person, ties, sort, yearFrom, yearTo };

  useEffect(() => {
    if (!name && !inchikey) return;
    const id = ++request.current;
    setLoading(true);
    studyListApi.get({ ...query, offset: 0, limit: PAGE }).then((response) => {
      if (id !== request.current) return;
      if (ties === 'any' && !chosen.current && !industryOnly && response.counts && response.counts.any === 0) {
        // Nothing tied to industry: show every study instead of an empty list.
        setTiesState('all');
        return;
      }
      setData(response);
      setStudies(response.studies ?? []);
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, name, inchikey, person, ties, sort, yearFrom, yearTo]);

  const loadMore = () => {
    const id = ++request.current;
    setLoading(true);
    studyListApi.get({ ...query, offset: studies.length, limit: PAGE }).then((response) => {
      if (id !== request.current) return;
      if (response.success) setStudies((current) => [...current, ...(response.studies ?? [])]);
      setLoading(false);
    });
  };

  if (!name && !inchikey) return null;
  if (data && !data.success && !data.counts) {
    return data.message ? (
      <section className="mb-6 rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-600">{data.message}</section>
    ) : null;
  }

  const total = data?.total ?? 0;
  const counts = data?.counts;
  const years = yearFrom || yearTo ? ` from ${yearFrom ?? 'the start'} to ${yearTo ?? 'today'}` : '';

  return (
    <section className="mb-6 rounded-lg border border-gray-200 bg-white p-6" aria-labelledby="study-list-heading">
      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-accent">Studies to review</p>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="study-list-heading" className="font-display text-xl text-gray-900">
          The studies behind this result
        </h2>
        <a
          href={studyListApi.csvUrl(query)}
          className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-900 hover:border-accent hover:text-accent"
          download
        >
          <Download size={14} aria-hidden="true" />
          Download CSV{counts ? ` (${fmt(total)})` : ''}
        </a>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-gray-700">
        Every study{years} with its DOI link and industry ties, to pick the papers to download and read. The CSV adds
        each study&apos;s authors, all its funders and its abstract.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Show studies by industry tie">
        {TIE_FILTERS.map((option) => {
          const count = counts?.[option.key];
          const active = ties === option.key;
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => setTies(option.key)}
              aria-pressed={active}
              disabled={count === 0 && !active}
              className={`rounded-full border px-3 py-1 text-sm ${active
                ? 'border-gray-900 bg-gray-900 text-white'
                : 'border-gray-200 text-gray-800 hover:border-gray-400 disabled:cursor-default disabled:opacity-40 disabled:hover:border-gray-200'}`}
            >
              {option.label}
              {count !== undefined && <span className={`ml-1.5 font-mono ${active ? 'text-gray-300' : 'text-gray-500'}`}>{fmt(count)}</span>}
            </button>
          );
        })}
        <label className="ml-auto flex items-center gap-2 text-sm text-gray-600">
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value as StudySort)}
            className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900">
            {SORTS.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
          </select>
        </label>
      </div>

      {loading && studies.length === 0 ? (
        <p className="mt-4 text-sm text-gray-600">Loading the studies…</p>
      ) : studies.length === 0 ? (
        <p className="mt-4 text-sm text-gray-600">No studies match this filter.</p>
      ) : (
        <>
          <ul className="mt-3">
            {studies.map((study, index) => <StudyRow key={`${study.doi ?? study.title}-${index}`} study={study} />)}
          </ul>
          <div className="mt-3 flex items-center justify-between text-sm text-gray-600">
            <span>Showing {fmt(studies.length)} of {fmt(total)}</span>
            {studies.length < total && (
              <button type="button" onClick={loadMore} disabled={loading}
                className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-900 hover:border-accent hover:text-accent disabled:opacity-50">
                {loading ? 'Loading…' : `Show ${fmt(Math.min(PAGE, total - studies.length))} more`}
              </button>
            )}
          </div>
        </>
      )}

      <p className="mt-5 border-t border-gray-100 pt-3 text-xs leading-relaxed text-gray-500">
        An industry tie means the paper names an industry funder or lists an author with a company or industry-backed
        affiliation. &ldquo;No industry tie found&rdquo; can also mean the paper has no funding information in the data,
        which is common before 2014.
      </p>
    </section>
  );
}
