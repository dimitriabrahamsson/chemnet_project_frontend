'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  industryApi,
  IndustryStudy,
  IndustryTiesKind,
  IndustryTiesResponse,
} from '@/services/api';
import { CATEGORY_COLORS, CATEGORY_DISPLAY_NAMES } from '@/constants/categories';
import { JOURNALS } from '@/constants/coverage';
import { INDUSTRY_GROUPS, INDUSTRY_METHODS_HREF } from '@/constants/industryGroups';

const fmt = (n: number) => n.toLocaleString('en-US');
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);
const typeName = (type: string) => CATEGORY_DISPLAY_NAMES[type] ?? type;

/** A 100% bar of the four groups, with a legend that gives every count. */
export function IndustryGroupBar({ groups, total }: { groups: Record<string, number>; total: number }) {
  return (
    <div>
      <div className="flex h-5 w-full overflow-hidden rounded-xs" role="img"
        aria-label={INDUSTRY_GROUPS.map((g) => `${g.label}: ${groups[g.key] ?? 0}`).join('; ')}>
        {INDUSTRY_GROUPS.map((g) => {
          const value = groups[g.key] ?? 0;
          return value > 0 ? (
            <div key={g.key} style={{ width: `${(value / Math.max(1, total)) * 100}%`, backgroundColor: g.color }}
              title={`${g.label}: ${fmt(value)} (${pct(value, total)}%)`} />
          ) : null;
        })}
      </div>
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm text-gray-700 sm:grid-cols-2">
        {INDUSTRY_GROUPS.map((g) => (
          <li key={g.key} className="flex items-center gap-2">
            <span aria-hidden className="inline-block h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: g.color }} />
            <span>{g.label}</span>
            <span className="ml-auto font-mono tabular-nums text-gray-900">
              {fmt(groups[g.key] ?? 0)} <span className="text-gray-500">({pct(groups[g.key] ?? 0, total)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StudyItem({ study }: { study: IndustryStudy }) {
  const href = study.url || (study.doi ? `https://doi.org/${study.doi}` : null);
  return (
    <li className="border-b border-gray-100 py-3 last:border-0">
      <div className="text-sm text-gray-900">
        {study.year && <span className="mr-2 font-mono text-gray-500">{study.year}</span>}
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="underline decoration-gray-300 underline-offset-2 hover:decoration-accent">
            {study.title}
            <ExternalLink size={12} aria-hidden="true" className="ml-1 inline" />
          </a>
        ) : study.title}
        {study.journal && JOURNALS.length > 1 && <span className="ml-2 italic text-gray-500">{study.journal}</span>}
      </div>
      <ul className="mt-1.5 space-y-1 text-sm text-gray-700">
        {study.organisations.map((org) => (
          <li key={org.name}>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[org.type] }} />
              {org.name}
            </span>
            <span className="text-gray-500"> · {typeName(org.type)}, {org.family_name.toLowerCase()}</span>
            {study.per_author && org.authors && org.authors.length > 0 && (
              <span> · {org.authors.length === 1 ? 'author' : 'authors'}: {org.authors.join('; ')}</span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-gray-500">
        {study.per_author
          ? `${study.authors_with_industry ?? 0} author${study.authors_with_industry === 1 ? '' : 's'} with an industry affiliation. `
          : 'The paper lists one combined affiliation for all authors, so the industry-affiliated author cannot be named. '}
        {study.industry_funders.length > 0
          ? `Industry funder${study.industry_funders.length > 1 ? 's' : ''} named: ${study.industry_funders.join('; ')}.`
          : study.has_funding_data === false
            ? 'No funding information in the data.'
            : 'Funders listed, none from industry.'}
      </p>
    </li>
  );
}

/**
 * Industry funding and industry-affiliated authors among the studies behind
 * one search result. Facts only: which affiliations the papers list.
 */
export default function IndustryTies({ kind, name, inchikey, person }: { kind: IndustryTiesKind; name: string; inchikey?: string; person?: number }) {
  const [data, setData] = useState<IndustryTiesResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!name && !inchikey) return;
    let cancelled = false;
    setLoading(true);
    setData(null);
    industryApi.getTies({ kind, name, inchikey, person }).then((response) => {
      if (!cancelled) {
        setData(response);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [kind, name, inchikey, person]);

  if (loading) {
    return (
      <section className="mb-6 rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-600">
        Checking the authors&apos; affiliations…
      </section>
    );
  }
  if (!data?.success || !data.groups || !data.studies) return null;

  const total = data.studies;
  const withAuthor = data.groups.both + data.groups.authored;
  const affiliated = data.affiliated_authors;
  const scope = kind === 'funder' ? `studies that name ${name} as a funder` : 'studies';
  // An industry funder's own studies all have an industry funder, so the four-way split says nothing new:
  // show only how many of them also have an industry-affiliated author.
  const industryFunder = kind === 'funder' && data.groups.neither === 0 && data.groups.authored === 0;

  return (
    <section className="mb-6 rounded-lg border border-gray-200 bg-white p-6" aria-labelledby="industry-ties-heading">
      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-accent">Industry ties</p>
      <h2 id="industry-ties-heading" className="font-display text-xl text-gray-900">
        Industry funding and industry-affiliated authors
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-gray-700">
        <strong>{fmt(withAuthor)}</strong> of {fmt(total)} {scope} ({pct(withAuthor, total)}%) {industryFunder ? 'also have' : 'have'} at least one author
        who lists a company or industry-backed organization as an affiliation.
        {data.groups.authored > 0 && (
          <>
            {' '}Of these, <strong>{fmt(data.authored_only_with_funding_data ?? 0)}</strong> list funders but none from
            industry, and {fmt(data.authored_only_without_funding_data ?? 0)} have no funding information in the data.
          </>
        )}
      </p>

      {industryFunder ? (
        <div className="mt-4 max-w-xl">
          <div className="flex h-5 w-full overflow-hidden rounded-xs bg-[#C8553D]" role="img"
            aria-label={`${fmt(withAuthor)} of ${fmt(total)} studies also have an industry-affiliated author`}>
            <div style={{ width: `${(withAuthor / Math.max(1, total)) * 100}%`, backgroundColor: INDUSTRY_GROUPS[0].color }} />
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-700">
            <li className="flex items-center gap-2"><span aria-hidden className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: INDUSTRY_GROUPS[0].color }} />Also an industry-affiliated author <span className="font-mono">{fmt(withAuthor)}</span></li>
            <li className="flex items-center gap-2"><span aria-hidden className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: INDUSTRY_GROUPS[1].color }} />Industry funding only <span className="font-mono">{fmt(total - withAuthor)}</span></li>
          </ul>
        </div>
      ) : (
        <div className="mt-4">
          <IndustryGroupBar groups={data.groups} total={total} />
        </div>
      )}

      {affiliated && affiliated.studies > 0 && (
        <div className="mt-5 rounded-md border border-[#EBA37F] bg-[#FDF4EE] p-4 text-sm text-gray-800">
          <p>
            Authors who list <strong>{affiliated.organisation}</strong> as their affiliation appear on{' '}
            <strong>{fmt(affiliated.studies)}</strong> {affiliated.studies === 1 ? 'study' : 'studies'} in the database.{' '}
            Of these, {fmt(affiliated.also_funded_by_it)} name {name} as a funder,{' '}
            {fmt(affiliated.other_funders_only ?? 0)} list funders but none from industry, and{' '}
            {fmt(affiliated.no_funding_data ?? 0)} have no funding information in the data.
          </p>
          <details className="mt-2">
            <summary className="cursor-pointer font-medium text-gray-900">
              Studies with authors from {affiliated.organisation} ({fmt(affiliated.studies)})
            </summary>
            <ul className="mt-2">
              {affiliated.study_list.map((study, index) => <StudyItem key={`${study.doi}-${index}`} study={study} />)}
            </ul>
          </details>
        </div>
      )}

      {data.top_organisations && data.top_organisations.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-gray-900">Organizations the industry-affiliated authors list</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {data.top_organisations.map((org) => (
              <li key={org.name} className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1 text-sm text-gray-800"
                title={`${typeName(org.type)}, ${org.family_name.toLowerCase()}`}>
                <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[org.type] }} />
                {org.name}
                <span className="font-mono text-gray-500">{fmt(org.studies ?? 0)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.authored_studies && data.authored_studies.length > 0 && (
        <details className="mt-5">
          <summary className="cursor-pointer text-sm font-semibold text-gray-900">
            Studies with industry-affiliated authors ({fmt(data.authored_total ?? data.authored_studies.length)})
          </summary>
          {(data.authored_total ?? 0) > data.authored_studies.length && (
            <p className="mt-1 text-xs text-gray-500">Showing the {fmt(data.authored_studies.length)} most recent.</p>
          )}
          <ul className="mt-2">
            {data.authored_studies.map((study, index) => <StudyItem key={`${study.doi}-${index}`} study={study} />)}
          </ul>
        </details>
      )}

      <p className="mt-5 border-t border-gray-100 pt-3 text-xs leading-relaxed text-gray-500">
        An industry affiliation is what the paper itself lists for an author. It does not show what the author did, whether
        the tie was disclosed in the paper, or that the results were affected. Funding comes from the paper&apos;s funding
        data, which is often missing before 2014.{' '}
        <Link href={INDUSTRY_METHODS_HREF} className="text-accent underline underline-offset-2">How we identify industry affiliations</Link>
      </p>
    </section>
  );
}
