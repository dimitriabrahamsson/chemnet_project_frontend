'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  fundingApi,
  FundingInsightsClass,
  FundingInsightsFunder,
  FundingInsightsResponse,
  FundingInsightsYear,
} from '@/services/api';
import { CATEGORY_COLORS, CATEGORY_DISPLAY_NAMES } from '@/constants/categories';

const CORPORATE = CATEGORY_COLORS.Company;
const BACKED = CATEGORY_COLORS['Industry Nonprofit'];
const INK = '#14213D';
const MUTED = '#5B6475';
const GRID = '#ECE8E1';
const EMPTY = '#DDD8CE';
// Darker amber for text on white (the tile amber is too light to read).
const BACKED_TEXT = '#9A5B12';
// Years with fewer funded studies than this are too thin to chart as shares.
const MIN_FUNDED_PER_YEAR = 100;

const CLASS_SHORT: Record<string, string> = {
  'Air pollutants and greenhouse gases': 'Air pollutants & greenhouse gases',
  'Nutrients (nitrogen and phosphorus)': 'Nutrients (N and P)',
  'Flame retardants and plasticizers': 'Flame retardants & plasticizers',
  'Petroleum hydrocarbons and PAHs': 'Petroleum hydrocarbons & PAHs',
  'Pharmaceuticals and hormones': 'Pharmaceuticals & hormones',
  'Plastics and polymers': 'Plastics & polymers',
  'Metals and metalloids': 'Metals & metalloids',
};
const shortClass = (name: string) => CLASS_SHORT[name] ?? name;
// "Petroleum hydrocarbons & PAHs" -> "petroleum hydrocarbons & PAHs"; "PFAS" stays.
const lowerFirst = (text: string) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);
const fmt = (n: number) => n.toLocaleString('en-US');
const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
const funderHref = (name: string) => `/companies?q=${encodeURIComponent(name)}`;
const typeName = (type: string) => CATEGORY_DISPLAY_NAMES[type] ?? type;

function Card({ kicker, title, intro, children }: { kicker: string; title: string; intro: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5 sm:p-7">
      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: '#0F6E6E' }}>{kicker}</p>
      <h3 className="font-display text-2xl font-semibold leading-tight text-ink sm:text-[26px]">{title}</h3>
      <p className="mb-5 mt-2 max-w-3xl text-sm leading-relaxed text-gray-600">{intro}</p>
      {children}
    </section>
  );
}

function Swatch({ color, round = false }: { color: string; round?: boolean }) {
  return <span aria-hidden className={`inline-block h-3 w-3 shrink-0 ${round ? 'rounded-full' : 'rounded-sm'}`} style={{ backgroundColor: color }} />;
}

/* 1. Waffle + trend ------------------------------------------------------ */

function IndustryShare({ totals, years }: { totals: NonNullable<FundingInsightsResponse['totals']>; years: FundingInsightsYear[] }) {
  // Studies with both a corporate and an industry-backed funder count once, as corporate.
  const corporateCells = Math.round(pct(totals.corporate, totals.funded));
  const backedCells = Math.max(0, Math.round(pct(totals.industry, totals.funded)) - corporateCells);
  const cells = Array.from({ length: 100 }, (_, i) =>
    i < corporateCells ? CORPORATE : i < corporateCells + backedCells ? BACKED : EMPTY,
  );
  const share = pct(totals.industry, totals.funded);
  const shown = years.filter((y) => y.funded >= MIN_FUNDED_PER_YEAR);
  const corp = shown.map((y) => pct(y.corporate, y.funded));
  const back = shown.map((y) => pct(y.industryBacked, y.funded));
  const top = Math.max(2, Math.ceil(Math.max(...corp, ...back, 0) / 2) * 2);
  const W = 640;
  const H = 240;
  const L = 40;
  const R = 150;
  const B = 28;
  const x = (i: number) => L + 8 + (i * (W - L - R - 16)) / Math.max(1, shown.length - 1);
  const y = (v: number) => H - B - (v / top) * (H - B - 12);
  const line = (series: number[]) => series.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ticks = Array.from({ length: top / 2 + 1 }, (_, i) => i * 2);
  const last = shown.length - 1;
  const first = shown[0];
  const end = shown[last];
  // Keep the two end labels apart when the lines finish close together.
  let corpLabelY = y(corp[last] ?? 0) + 4;
  let backLabelY = y(back[last] ?? 0) + 4;
  if (Math.abs(corpLabelY - backLabelY) < 16) {
    if (corpLabelY <= backLabelY) backLabelY = corpLabelY + 16;
    else corpLabelY = backLabelY + 16;
  }

  return (
    <Card
      kicker="Industry share"
      title={`About ${Math.round(share)} in every 100 studies that list a funder name an industry funder`}
      intro={
        <>
          Each square is 1% of the {fmt(totals.funded)} studies that list a funder. {fmt(totals.industry)} studies name a
          corporate funder (red) or an industry-backed nonprofit (amber). The rest name only government, university or foundation funders.
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-8">
        <figure className="m-0 w-full max-w-[240px] shrink-0">
          <svg viewBox="0 0 256 256" className="block w-full" role="img" aria-label={`${Math.round(share)} of 100 funded studies name an industry funder`}>
            {cells.map((fill, i) => (
              <rect key={i} x={(i % 10) * 26} y={Math.floor(i / 10) * 26} width={22} height={22} rx={3} fill={fill} />
            ))}
          </svg>
          <figcaption className="mt-3 space-y-1 text-xs text-gray-700">
            <span className="flex items-center gap-2"><Swatch color={CORPORATE} />Corporate: {fmt(totals.corporate)} studies</span>
            <span className="flex items-center gap-2"><Swatch color={BACKED} />Industry-backed only: {fmt(totals.industry - totals.corporate)} studies</span>
            <span className="flex items-center gap-2"><Swatch color={EMPTY} />No industry funder</span>
          </figcaption>
        </figure>
        {shown.length > 1 && (
          <figure className="m-0 min-w-0 flex-1 basis-[420px]">
            <figcaption className="mb-1 text-sm font-semibold text-ink">Share of funded studies, by year</figcaption>
            <div className="overflow-x-auto"><div className="min-w-[520px]">
            <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label="Share of funded studies with a corporate or industry-backed funder, by year">
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={GRID} />
                  <text x={L - 8} y={y(t) + 4} fontSize={11} fill={MUTED} textAnchor="end">{t}%</text>
                </g>
              ))}
              {shown.map((row, i) =>
                i % 2 === 0 || i === last ? (
                  <text key={row.year} x={x(i)} y={H - 8} fontSize={11} fill={MUTED} textAnchor="middle">{row.year}</text>
                ) : null,
              )}
              <polyline points={line(corp)} fill="none" stroke={CORPORATE} strokeWidth={2.5} />
              <polyline points={line(back)} fill="none" stroke={BACKED} strokeWidth={2.5} />
              {corp.map((v, i) => <circle key={`c${i}`} cx={x(i)} cy={y(v)} r={3} fill={CORPORATE}><title>{`${shown[i].year}: corporate ${v.toFixed(1)}%`}</title></circle>)}
              {back.map((v, i) => <circle key={`b${i}`} cx={x(i)} cy={y(v)} r={3} fill={BACKED}><title>{`${shown[i].year}: industry-backed ${v.toFixed(1)}%`}</title></circle>)}
              <text x={x(last) + 10} y={corpLabelY} fontSize={12} fontWeight={600} fill={CORPORATE}>Corporate {corp[last].toFixed(1)}%</text>
              <text x={x(last) + 10} y={backLabelY} fontSize={12} fontWeight={600} fill={BACKED_TEXT}>Industry-backed {back[last].toFixed(1)}%</text>
            </svg>
            </div></div>
            <p className="mt-1 text-xs text-gray-600">
              Corporate funders appear in {corp[0].toFixed(1)}% of funded studies in {first.year} and {corp[last].toFixed(1)}% in {end.year}.
              Years with fewer than {MIN_FUNDED_PER_YEAR} funded studies are left out.
            </p>
          </figure>
        )}
      </div>
    </Card>
  );
}

/* 2. Industry ties within each chemical class ---------------------------- */

const FUNDER_ONLY = CORPORATE;
const FUNDER_AND_AUTHOR = '#8E3A28';
const AUTHOR_ONLY = '#E6A08F';

type TieRow = { name: string; label: string; studies: number; funded: number; both: number; authored: number; tied: number; share: number };

function tieRow(name: string, label: string, counts: { studies?: number; tieFunded?: number; tieBoth?: number; tieAuthored?: number }): TieRow {
  const studies = counts.studies ?? 0;
  const funded = counts.tieFunded ?? 0;
  const both = counts.tieBoth ?? 0;
  const authored = counts.tieAuthored ?? 0;
  const tied = funded + both + authored;
  return { name, label, studies, funded, both, authored, tied, share: pct(tied, studies) };
}

function TieLegend() {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-700">
      <li className="flex items-center gap-2"><Swatch color={FUNDER_ONLY} />Industry funder only</li>
      <li className="flex items-center gap-2"><Swatch color={FUNDER_AND_AUTHOR} />Industry funder and author</li>
      <li className="flex items-center gap-2"><Swatch color={AUTHOR_ONLY} />Industry author only</li>
    </ul>
  );
}

/** Stacked bars: each row's share of studies with an industry funder only, both, or an industry author only. */
function TieBars({ rows, average, ariaLabel, labelWidth = 290 }: { rows: TieRow[]; average: number; ariaLabel: string; labelWidth?: number }) {
  const max = Math.max(10, Math.ceil(Math.max(average, ...rows.map((r) => r.share)) / 5) * 5);
  const W = 1000;
  const RIGHT = 160;
  const RH = 36;
  const BAR = 20;
  const H = rows.length * RH + 40;
  const X = (v: number) => labelWidth + (v / max) * (W - labelWidth - RIGHT);
  const ticks = Array.from({ length: max / 5 + 1 }, (_, i) => i * 5);
  const segments = (r: TieRow) => [
    { key: 'funded', value: r.funded, color: FUNDER_ONLY, label: 'Industry funder only' },
    { key: 'both', value: r.both, color: FUNDER_AND_AUTHOR, label: 'Industry funder and author' },
    { key: 'authored', value: r.authored, color: AUTHOR_ONLY, label: 'Industry author only' },
  ];
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[720px]">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={X(t)} x2={X(t)} y1={0} y2={H - 26} stroke={GRID} />
            <text x={X(t)} y={H - 8} fontSize={12} fill={MUTED} textAnchor="middle">{t}%</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const y = i * RH + 8;
          let x = X(0);
          return (
            <g key={r.name}>
              <text x={0} y={y + 15} fontSize={15} fill={INK}>{r.label}</text>
              {segments(r).map((seg) => {
                const w = X(pct(seg.value, r.studies)) - X(0);
                const rect = (
                  <rect key={seg.key} x={x} y={y} width={w} height={BAR} fill={seg.color}>
                    <title>{`${seg.label}: ${fmt(seg.value)} of ${fmt(r.studies)} studies (${pct(seg.value, r.studies).toFixed(1)}%)`}</title>
                  </rect>
                );
                x += w;
                return rect;
              })}
              <text x={x + 8} y={y + 15} fontSize={13} fontWeight={600} fill={INK} style={{ fontFeatureSettings: '"tnum"' }}>
                {r.share.toFixed(1)}%
              </text>
              <text x={W} y={y + 15} fontSize={12} fill={MUTED} textAnchor="end">{fmt(r.studies)} studies</text>
            </g>
          );
        })}
        <line x1={X(average)} x2={X(average)} y1={0} y2={H - 26} stroke={INK} strokeDasharray="4 3" />
        <text x={X(average) + 4} y={H - 28} fontSize={12} fill={INK}>average {average.toFixed(1)}%</text>
      </svg>
      </div>
    </div>
  );
}

function ClassTies({ classes, totals }: { classes: FundingInsightsClass[]; totals: NonNullable<FundingInsightsResponse['totals']> }) {
  const rows = classes
    .filter((c) => (c.studies ?? 0) > 0)
    .map((c) => tieRow(c.name, shortClass(c.name), c))
    .sort((a, b) => b.share - a.share);
  if (!rows.length || !totals.classStudies) return null;
  const average = pct(totals.classStudiesTied ?? 0, totals.classStudies);
  const top = rows[0];
  const bottom = rows[rows.length - 1];
  const authorsLead = rows.every((r) => r.authored + r.both > r.funded);
  return (
    <Card
      kicker="Chemicals studied"
      title="How often do studies of each chemical class have an industry tie?"
      intro={
        <>
          Each bar is the share of a chemical class&apos;s studies with an industry funder, an industry-affiliated author, or both. Every
          class is measured against its own studies, so the many government-funded studies do not skew the comparison. The dashed line is
          the average across all {fmt(totals.classStudies)} studies that mention a chemical class ({average.toFixed(1)}%).{' '}
          {top.label} studies are the most often industry-tied ({top.share.toFixed(1)}%),{' '}
          {lowerFirst(bottom.label)} the least ({bottom.share.toFixed(1)}%).
          {authorsLead && ' In every class, most industry ties involve an industry-affiliated author rather than funding alone.'}
        </>
      }
    >
      <TieLegend />
      <TieBars rows={rows} average={average} ariaLabel="Share of each chemical class's studies with an industry funder or industry-affiliated author" />
      <p className="mt-2 text-xs text-gray-600">
        Industry means corporate and industry-backed organisations. A study can mention several classes. Funding data is thin before 2014, so
        earlier industry ties come mostly from author affiliations.{' '}
        <Link href="/methods/industry-affiliations" className="underline">How affiliations are matched</Link>.
      </p>
    </Card>
  );
}

/* 2b. Industry ties by country -------------------------------------------- */

// The site's country names that the world map spells differently.
const MAP_NAMES: Record<string, string> = { 'United States of America': 'United States' };
const MAP_BINS: { from: number; to: number; color: string }[] = [
  { from: 0, to: 8, color: '#F6E3DD' },
  { from: 8, to: 11, color: '#EDBBAE' },
  { from: 11, to: 14, color: '#DE8C78' },
  { from: 14, to: 17, color: CORPORATE },
  { from: 17, to: Infinity, color: '#8E3A28' },
];
// A cool, neutral gray, so "too few studies" never reads as a pale shade of the warm scale.
const MAP_NO_DATA = '#C5CBD3';
const binColor = (share: number) => (MAP_BINS.find((b) => share >= b.from && share < b.to) ?? MAP_BINS[0]).color;
const binLabel = (b: { from: number; to: number }) => (b.to === Infinity ? `${b.from}% or more` : b.from === 0 ? `under ${b.to}%` : `${b.from}–${b.to}%`);
const BAR_COUNTRIES = 24;

type MapShape = { name: string; d: string };

function useWorldShapes(width: number, height: number) {
  const [shapes, setShapes] = useState<{ sphere: string; countries: MapShape[] } | null>(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all([import('d3-geo'), import('topojson-client'), import('world-atlas/countries-110m.json')]).then(([geo, topo, atlas]) => {
      if (cancelled) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const world = ((atlas as any).default ?? atlas) as any;
      const collection = topo.feature(world, world.objects.countries) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name: string }>;
      const projection = geo.geoNaturalEarth1().fitExtent([[0, 6], [width, height - 6]], { type: 'Sphere' });
      const path = geo.geoPath(projection);
      setShapes({
        sphere: path({ type: 'Sphere' }) ?? '',
        countries: collection.features
          .filter((f) => f.properties.name !== 'Antarctica')
          .map((f) => ({ name: MAP_NAMES[f.properties.name] ?? f.properties.name, d: path(f) ?? '' })),
      });
    });
    return () => { cancelled = true; };
  }, [width, height]);
  return shapes;
}

function CountryTies({ ties }: { ties: NonNullable<FundingInsightsResponse['countryTies']> }) {
  const W = 1000;
  const H = 500;
  const shapes = useWorldShapes(W, H);
  const rows = ties.countries.map((c) => tieRow(c.name, c.name, c));
  const byName = new Map(rows.map((r) => [r.name, r]));
  const average = pct(ties.totals.withCountryTied ?? 0, ties.totals.withCountry ?? 0);
  const ranked = [...rows].sort((a, b) => b.share - a.share);
  const bars = [...rows].sort((a, b) => b.studies - a.studies).slice(0, BAR_COUNTRIES).sort((a, b) => b.share - a.share);
  // The text describes the countries in the bars; smaller countries get their own sentence.
  const barRanked = [...bars];
  const highest = barRanked.slice(0, 3);
  const lowest = barRanked[barRanked.length - 1];
  const barNames = new Set(bars.map((r) => r.name));
  const smallerTop = ranked.filter((r) => !barNames.has(r.name)).slice(0, 2).filter((r) => r.share > (highest[0]?.share ?? 0));
  const listNames = (list: TieRow[]) => list.map((r) => `${r.name} (${r.share.toFixed(1)}%)`).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const missing = shapes ? rows.filter((r) => !shapes.countries.some((s) => s.name === r.name)).map((r) => r.name) : [];
  const unknownShare = pct((ties.totals.studies ?? 0) - (ties.totals.withCountry ?? 0), ties.totals.studies ?? 0);
  if (!rows.length) return null;
  return (
    <Card
      kicker="Where the research comes from"
      title="Where do studies most often have an industry tie?"
      intro={
        <>
          The share of each country&apos;s studies with an industry funder or an industry-affiliated author. A study counts for every
          country among its authors&apos; affiliations. Among the {bars.length} countries with the most studies, {listNames(highest)}{' '}
          {highest.length > 1 ? 'are' : 'is'} highest and {lowest.name} is lowest ({lowest.share.toFixed(1)}%).
          {smallerTop.length > 0 && ` Among countries with fewer studies, ${listNames(smallerTop)} ${smallerTop.length > 1 ? 'are' : 'is'} higher still.`}{' '}
          The average across studies with a known country is {average.toFixed(1)}%.
        </>
      }
    >
      <figure>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label="World map of the share of each country's studies with an industry tie">
          {shapes ? (
            <>
              <path d={shapes.sphere} fill="#F4F2ED" />
              {shapes.countries.map((c, i) => {
                const r = byName.get(c.name);
                return (
                  <path key={`${c.name}-${i}`} d={c.d} fill={r ? binColor(r.share) : MAP_NO_DATA} stroke="#FFFFFF" strokeWidth={0.5}>
                    <title>
                      {r
                        ? `${r.name}: ${r.share.toFixed(1)}% of ${fmt(r.studies)} studies have an industry tie`
                        : `${c.name}: fewer than ${fmt(ties.minStudies)} studies`}
                    </title>
                  </path>
                );
              })}
            </>
          ) : (
            <rect x={0} y={0} width={W} height={H} fill="#F4F2ED" rx={8} />
          )}
        </svg>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-gray-700">
          {MAP_BINS.map((b) => (
            <li key={b.from} className="flex items-center gap-1.5"><Swatch color={b.color} />{binLabel(b)}</li>
          ))}
          <li className="flex items-center gap-1.5"><Swatch color={MAP_NO_DATA} />fewer than {fmt(ties.minStudies)} studies</li>
        </ul>
      </figure>
      <h4 className="mb-2 mt-8 text-base font-semibold text-ink">The {bars.length} countries with the most studies</h4>
      <TieLegend />
      <TieBars rows={bars} average={average} labelWidth={200} ariaLabel="Share of each country's studies with an industry funder or industry-affiliated author" />
      <p className="mt-2 text-xs text-gray-600">
        Countries come from author affiliations; {Math.round(unknownShare)}% of studies have no recognizable country (mostly older papers
        that list all affiliations as one block) and are left out.
        {missing.length > 0 && ` Too small to show on the map: ${missing.join(', ')}.`}
      </p>
    </Card>
  );
}

/* 3. Heatmap ------------------------------------------------------------- */

function FunderHeatmap({ funders, classNames }: { funders: FundingInsightsFunder[]; classNames: string[] }) {
  return (
    <Card
      kicker="Who funds what"
      title="Which chemicals each industry funder pays to study"
      intro={
        <>
          The {funders.length} industry funders with the most studies. Each cell is the share of that funder&apos;s studies that
          mention the chemical class. The Studies column gives each funder&apos;s number of studies; an amber dot before a name marks an industry-backed nonprofit.
        </>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] border-separate border-spacing-0.5">
          <thead>
            <tr>
              <th scope="col" className="w-[230px] pb-2 text-left align-bottom text-xs font-semibold text-gray-600">Funder</th>
              <th scope="col" className="w-[52px] pb-2 pr-2 text-right align-bottom text-xs font-semibold text-gray-600">Studies</th>
              {classNames.map((c) => (
                <th key={c} scope="col" className="px-0.5 pb-2 text-center align-bottom text-[11px] font-semibold leading-tight text-gray-600">{shortClass(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {funders.map((f) => (
              <tr key={f.name}>
                <th scope="row" className="py-0.5 pr-3 text-left text-sm font-medium leading-snug text-ink">
                  {f.type === 'Industry Nonprofit' && (
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: BACKED }} title="Industry-backed nonprofit">
                      <span className="sr-only">Industry-backed nonprofit:</span>
                    </span>
                  )}
                  <Link href={funderHref(f.name)} className="hover:underline">{f.name}</Link>
                </th>
                <td className="py-0.5 pr-2 text-right align-middle font-mono text-xs text-gray-600">{f.studies}</td>
                {classNames.map((c) => {
                  const count = f.classes[c] ?? 0;
                  const share = pct(count, f.studies);
                  const alpha = Math.min(1, share / 60);
                  return (
                    <td key={c} className="p-0">
                      <div
                        className="flex h-8 items-center justify-center rounded-xs font-mono text-xs"
                        style={{
                          backgroundColor: count ? `rgba(200, 85, 61, ${Math.max(0.12, alpha).toFixed(2)})` : '#F6F4EF',
                          color: alpha > 0.55 ? '#FFFFFF' : INK,
                        }}
                        title={count ? `${f.name}: ${count} of ${f.studies} studies (${Math.round(share)}%) mention ${c.toLowerCase()}` : undefined}
                      >
                        {count ? Math.round(share) : ''}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-gray-600">Values are percentages of each funder&apos;s studies. Click a funder to see its studies and profile.</p>
    </Card>
  );
}

/* 4. Small multiples ----------------------------------------------------- */

function FunderTimelines({ funders, years }: { funders: FundingInsightsFunder[]; years: number[] }) {
  const peak = Math.max(1, ...funders.flatMap((f) => years.map((y) => f.years[String(y)] ?? 0)));
  const step = 20;
  const width = years.length * step - 6;
  return (
    <Card
      kicker="Over time"
      title="When the biggest industry funders were active"
      intro={
        <>
          Studies per year for the {funders.length} largest industry funders, all on the same scale (tallest bar = {peak} studies).
          Some funded a burst of work, others fund steadily.
        </>
      }
    >
      <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {funders.map((f) => {
          const values = years.map((y) => f.years[String(y)] ?? 0);
          const topYear = years[values.indexOf(Math.max(...values))];
          const color = CATEGORY_COLORS[f.type] ?? CORPORATE;
          return (
            <li key={f.name} className="min-w-0 rounded-md border border-gray-200 px-4 py-3.5">
              <Link href={funderHref(f.name)} className="block min-h-[2.5rem] text-sm font-semibold leading-snug text-ink hover:underline">{f.name}</Link>
              <p className="mb-2 mt-0.5 text-xs text-gray-600">
                <span className="font-mono">{f.studies}</span> studies · {typeName(f.type)} · peak {topYear}
              </p>
              <svg viewBox={`0 0 ${width} 64`} className="block w-full" role="img" aria-label={`${f.name}: studies per year, ${years[0]} to ${years[years.length - 1]}`}>
                {values.map((v, i) => (
                  <g key={years[i]}>
                    <rect x={i * step} y={60} width={step - 6} height={1} fill="#CFCAC0" />
                    {v > 0 && (
                      <rect x={i * step} y={60 - (v / peak) * 56} width={step - 6} height={Math.max((v / peak) * 56, 1.5)} rx={1} fill={color}>
                        <title>{`${years[i]}: ${v} ${v === 1 ? 'study' : 'studies'}`}</title>
                      </rect>
                    )}
                  </g>
                ))}
              </svg>
              <div className="flex justify-between text-[11px] text-gray-600">
                <span>{years[0]}</span>
                <span>{years[years.length - 1]}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* Page section ----------------------------------------------------------- */

export default function FundingInsights() {
  const [data, setData] = useState<FundingInsightsResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    fundingApi.getFundingInsights().then((result) => {
      if (!cancelled) setData(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const years = useMemo(
    () => (data?.years ?? []).filter((y) => y.funded >= MIN_FUNDED_PER_YEAR),
    [data],
  );

  if (!data) {
    return <p className="py-10 text-center text-gray-500">Loading more charts…</p>;
  }
  if (!data.success || !data.totals || !data.chemicalClasses || !data.topIndustryFunders) {
    return <p className="py-10 text-center text-gray-600">{data.message ?? 'Could not load these charts.'}</p>;
  }

  const funders = data.topIndustryFunders;
  const classNames = data.chemicalClasses.map((c) => c.name);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl text-ink">A closer look at industry funding</h2>
        <p className="mt-2 max-w-3xl text-base text-gray-600">
          How much of the research industry pays for, how that has changed, which chemicals it studies and who the biggest industry funders are.
          Counts are studies: a funder named several times on one paper counts once.
        </p>
      </div>
      <IndustryShare totals={data.totals} years={data.years ?? []} />
      <ClassTies classes={data.chemicalClasses} totals={data.totals} />
      {data.countryTies && <CountryTies ties={data.countryTies} />}
      <FunderHeatmap funders={funders} classNames={classNames} />
      {years.length > 1 && <FunderTimelines funders={funders.slice(0, 12)} years={years.map((y) => y.year)} />}
    </div>
  );
}
