'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { industryApi, IndustryTiesResponse } from '@/services/api';
import { CATEGORY_COLORS, CATEGORY_DISPLAY_NAMES } from '@/constants/categories';
import { INDUSTRY_GROUPS, INDUSTRY_METHODS_HREF } from '@/constants/industryGroups';
import { IndustryGroupBar } from '@/components/IndustryTies';

const fmt = (n: number) => n.toLocaleString('en-US');
const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
const typeName = (type: string) => CATEGORY_DISPLAY_NAMES[type] ?? type;

/**
 * Data Charts section: how many studies have industry funding, an
 * industry-affiliated author, both or neither, by year, and which
 * organizations the industry-affiliated authors list most often.
 */
export default function IndustryTiesOverview() {
  const [data, setData] = useState<IndustryTiesResponse | null>(null);

  useEffect(() => {
    industryApi.getTies().then(setData);
  }, []);

  if (!data) {
    return <p className="text-sm text-gray-600">Loading industry ties…</p>;
  }
  if (!data.success || !data.groups || !data.studies) {
    return <p className="text-sm text-gray-600">{data.message || 'Industry ties are not available.'}</p>;
  }

  const total = data.studies;
  const withAuthor = data.groups.both + data.groups.authored;
  const funded = data.groups.both + data.groups.funded;
  const years = data.by_year ?? [];
  const organisations = data.top_organisations ?? [];
  const maxOrg = Math.max(1, ...organisations.map((org) => org.studies ?? 0));

  // Stacked columns: share of each year's studies in the three industry groups.
  const W = 720;
  const H = 260;
  const L = 40;
  const B = 26;
  const T = 10;
  const shares = years.map((row) => {
    const all = row.both + row.funded + row.authored + row.neither;
    return { year: row.year, all, both: pct(row.both, all), funded: pct(row.funded, all), authored: pct(row.authored, all) };
  });
  const top = Math.max(5, Math.ceil(Math.max(0, ...shares.map((s) => s.both + s.funded + s.authored)) / 5) * 5);
  const band = (W - L - 8) / Math.max(1, shares.length);
  const y = (v: number) => H - B - (v / top) * (H - B - T);
  const ticks = Array.from({ length: top / 5 + 1 }, (_, i) => i * 5);
  // Leading years with (almost) no funding data: their bars can only show author ties.
  let noFundingYears = 0;
  while (noFundingYears < shares.length && shares[noFundingYears].both + shares[noFundingYears].funded < 0.5) noFundingYears += 1;
  if (noFundingYears === shares.length) noFundingYears = 0;
  const tied = withAuthor + data.groups.funded;
  const tiedPer100 = Math.round(pct(tied, total));
  // Two columns of organizations, each with the same bar scale.
  const half = Math.ceil(organisations.length / 2);
  const orgColumns = organisations.length > 12 ? [organisations.slice(0, half), organisations.slice(half)] : [organisations];

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5 sm:p-7" aria-labelledby="industry-overview-heading">
      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-accent">Industry ties</p>
      <h3 id="industry-overview-heading" className="font-display text-2xl font-semibold leading-tight text-ink sm:text-[26px]">
        {tiedPer100} in every 100 studies have an industry funder or an industry-affiliated author
      </h3>
      <p className="mb-5 mt-2 max-w-3xl text-sm leading-relaxed text-gray-600">
        <strong>{fmt(withAuthor)}</strong> of {fmt(total)} studies ({pct(withAuthor, total).toFixed(1)}%) have at least one
        author who lists a company or an industry-backed organization as an affiliation. By comparison, {fmt(funded)} studies
        ({pct(funded, total).toFixed(1)}%) name an industry funder. Of the {fmt(data.groups.authored)} studies with an industry
        author but no industry funder, <strong>{fmt(data.authored_only_with_funding_data ?? 0)}</strong> list other funders
        and {fmt(data.authored_only_without_funding_data ?? 0)} have no funding information in the data.
      </p>

      <IndustryGroupBar groups={data.groups} total={total} />

      <h4 className="mt-8 text-sm font-semibold text-gray-900">Share of each year&apos;s studies with an industry tie</h4>
      <p className="mt-1 text-xs text-gray-500">
        {noFundingYears > 0
          ? `The papers' records carry almost no funding data before ${shares[noFundingYears].year} (shaded), so those years can show industry authorship only. The rise in ${shares[noFundingYears].year} comes from funding data starting, not from a change in the research.`
          : 'Funding data is sparse in the earliest years, so they understate industry funding but not industry authorship.'}
      </p>
      <div className="mt-3 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[560px]" role="img"
          aria-label="Share of studies per year with an industry funder, an industry-affiliated author, or both">
          {noFundingYears > 0 && (
            <g>
              <rect x={L + 2} y={T - 6} width={noFundingYears * band + 2} height={H - B - T + 6} fill="#F1EEE8" />
              <text x={L + 2 + (noFundingYears * band) / 2} y={T + 10} textAnchor="middle" fontSize={11} fill="#5B6475">
                No funding data in these years
              </text>
            </g>
          )}
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={L} x2={W} y1={y(tick)} y2={y(tick)} stroke="#ECE8E1" />
              <text x={L - 6} y={y(tick) + 4} textAnchor="end" fontSize={11} fill="#5B6475">{tick}%</text>
            </g>
          ))}
          {shares.map((s, i) => {
            const x = L + 4 + i * band;
            let base = 0;
            return (
              <g key={s.year}>
                {INDUSTRY_GROUPS.filter((g) => g.key !== 'neither').map((g) => {
                  const value = s[g.key as 'both' | 'funded' | 'authored'];
                  const rect = (
                    <rect key={g.key} x={x + 1} width={Math.max(1, band - 3)} y={y(base + value)} height={y(base) - y(base + value)} fill={g.color}>
                      <title>{`${s.year}: ${g.label} ${value.toFixed(1)}% of ${fmt(s.all)} studies`}</title>
                    </rect>
                  );
                  base += value;
                  return rect;
                })}
                {(i % 2 === 0 || shares.length <= 12) && (
                  <text x={x + band / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="#5B6475">{s.year}</text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {organisations.length > 0 && (
        <>
          <h4 className="mt-8 text-sm font-semibold text-gray-900">Organizations listed most often by industry-affiliated authors</h4>
          <p className="mt-1 text-xs text-gray-500">Number of studies with at least one author from each organization.</p>
          <div className={`mt-3 grid gap-x-10 gap-y-1.5 ${orgColumns.length > 1 ? 'lg:grid-cols-2' : ''}`}>
          {orgColumns.map((column, columnIndex) => (
          <ul key={columnIndex} className="space-y-1.5">
            {column.map((org) => (
              <li key={org.name} className="grid grid-cols-[minmax(0,14rem)_1fr] items-center gap-3 text-sm lg:grid-cols-[minmax(0,15rem)_1fr]">
                <span className="text-gray-900" title={`${typeName(org.type)}, ${org.family_name.toLowerCase()}`}>
                  {org.name}
                  <span className="block text-xs text-gray-500">{typeName(org.type)} · {org.family_name}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-3 rounded-xs" style={{ width: `${((org.studies ?? 0) / maxOrg) * 100}%`, backgroundColor: CATEGORY_COLORS[org.type] }} />
                  <span className="font-mono text-xs text-gray-700">{fmt(org.studies ?? 0)}</span>
                </span>
              </li>
            ))}
          </ul>
          ))}
          </div>
        </>
      )}

      <p className="mt-6 border-t border-gray-100 pt-3 text-xs leading-relaxed text-gray-500">
        An industry affiliation is what the paper lists for an author. It does not show what the author did, whether the tie
        was disclosed, or that the results were affected.{' '}
        <Link href={INDUSTRY_METHODS_HREF} className="text-accent underline underline-offset-2">How we identify industry affiliations</Link>
      </p>
    </section>
  );
}
