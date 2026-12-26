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
const GOVERNMENT = CATEGORY_COLORS.Government;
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
      title={`About ${Math.round(share)} in every 100 funded studies name an industry funder`}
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

/* 2. Dumbbell ------------------------------------------------------------ */

// Gap labels: at least this many points apart counts as a lean.
const LEAN_PTS = 1;

type Series = {
  key: string;
  label: string;
  legend: string;
  color: string;
  hollow?: boolean;
  share: (c: FundingInsightsClass) => number;
  count: (c: FundingInsightsClass) => number;
};

function gapText(diff: number) {
  if (Math.abs(diff) < 0.5) return '0';
  return `${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(Math.abs(diff) < 10 ? 1 : 0)}`;
}

function Dot({ x, y, color, hollow, title }: { x: number; y: number; color: string; hollow?: boolean; title: string }) {
  return hollow ? (
    <circle cx={x} cy={y} r={6} fill="white" stroke={color} strokeWidth={3}><title>{title}</title></circle>
  ) : (
    <circle cx={x} cy={y} r={7} fill={color}><title>{title}</title></circle>
  );
}

function ClassDumbbell({ classes, totals }: { classes: FundingInsightsClass[]; totals: NonNullable<FundingInsightsResponse['totals']> }) {
  // Older API answers have no author counts: fall back to funding alone.
  const withAuthors = totals.governmentOnly !== undefined && totals.industryAuthored !== undefined && classes.every((c) => c.authoredShare !== undefined);
  const base: Series = withAuthors
    ? {
        key: 'gov', label: 'Government only', legend: 'Government-funded studies with no industry tie', color: GOVERNMENT,
        share: (c) => c.governmentOnlyShare ?? 0, count: (c) => c.governmentOnly ?? 0,
      }
    : {
        key: 'gov', label: 'Government', legend: 'Studies with government funding', color: GOVERNMENT,
        share: (c) => c.governmentShare, count: (c) => c.government,
      };
  const industry: Series[] = [
    {
      key: 'funded', label: 'Industry funder', legend: 'Studies with an industry funder', color: CORPORATE,
      share: (c) => c.industryShare, count: (c) => c.industry,
    },
    ...(withAuthors
      ? [{
          key: 'authored', label: 'Industry author', legend: 'Studies with an industry-affiliated author', color: CORPORATE, hollow: true,
          share: (c: FundingInsightsClass) => c.authoredShare ?? 0, count: (c: FundingInsightsClass) => c.authored ?? 0,
        }]
      : []),
  ];
  const gaps = (c: FundingInsightsClass) => industry.map((s) => s.share(c) - base.share(c));
  const meanGap = (c: FundingInsightsClass) => gaps(c).reduce((a, b) => a + b, 0) / industry.length;
  const rows = [...classes].sort((a, b) => meanGap(b) - meanGap(a));
  const all = [base, ...industry];
  const max = Math.max(10, Math.ceil(Math.max(...rows.flatMap((r) => all.map((s) => s.share(r)))) / 10) * 10);
  const W = 1000;
  const LW = 290;
  const GAP_COL = 82;
  const RIGHT = industry.length * GAP_COL + 30;
  const RH = 36;
  const TOP = 30;
  const H = rows.length * RH + TOP + 34;
  const X = (v: number) => LW + (v / max) * (W - LW - RIGHT);
  const ticks = Array.from({ length: max / 10 + 1 }, (_, i) => i * 10);
  const gapX = (i: number) => W - (industry.length - i) * GAP_COL + GAP_COL / 2;
  const gapColor = (d: number) => (d >= LEAN_PTS ? CORPORATE : d <= -LEAN_PTS ? GOVERNMENT : MUTED);
  const biggest = rows[0];
  // Where counting authors moves the picture most, compared with funders alone.
  const shift = withAuthors
    ? [...rows].sort((a, b) => Math.abs(industry[1].share(b) - b.industryShare) - Math.abs(industry[1].share(a) - a.industryShare))[0]
    : null;

  const title = withAuthors
    ? 'What do industry-tied studies focus on, compared with government?'
    : 'What does industry fund, compared with government?';
  const intro = withAuthors ? (
    <>
      Industry reaches research through its funding and through its own scientists. Of {fmt(totals.anyIndustryTie ?? 0)} studies
      with an industry tie, {fmt(totals.industry)} name an industry funder and {fmt(totals.industryAuthored ?? 0)} have an author with
      an industry affiliation (some have both). Each dot is the share of a group&apos;s studies that mention a chemical class; blue is
      the {fmt(totals.governmentOnly ?? 0)} government-funded studies with no industry tie. Industry-tied studies lean most towards{' '}
      {lowerFirst(shortClass(biggest.name))}
      {shift && Math.abs(industry[1].share(shift) - shift.industryShare) >= LEAN_PTS ? (
        <>
          ; counting authors changes the picture most for {lowerFirst(shortClass(shift.name))} ({shift.industryShare}% of
          industry-funded studies, {industry[1].share(shift)}% of studies with an industry author).
        </>
      ) : '.'}
    </>
  ) : (
    <>
      Share of government-funded studies ({fmt(totals.government)}) and industry-funded studies ({fmt(totals.industry)}) that
      mention each chemical class. A study can mention several classes. Industry-funded studies lean most towards{' '}
      {lowerFirst(shortClass(biggest.name))}.
    </>
  );

  return (
    <Card kicker="Chemicals studied" title={title} intro={intro}>
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-700">
        {all.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            {s.hollow
              ? <span aria-hidden className="inline-block h-3 w-3 shrink-0 rounded-full border-[3px] bg-white" style={{ borderColor: s.color }} />
              : <Swatch color={s.color} round />}
            {s.legend}
          </li>
        ))}
      </ul>
      <div className="overflow-x-auto">
        <div className="min-w-[760px]">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Chemical classes in ${all.map((s) => s.label.toLowerCase()).join(', ')} studies`}>
          {industry.map((s, i) => (
            <text key={s.key} x={gapX(i)} y={14} fontSize={12} fontWeight={600} fill={MUTED} textAnchor="middle">{s.label.replace('Industry a', 'A').replace('Industry f', 'F')}</text>
          ))}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={X(t)} x2={X(t)} y1={TOP - 6} y2={H - 26} stroke={GRID} />
              <text x={X(t)} y={H - 8} fontSize={12} fill={MUTED} textAnchor="middle">{t}%</text>
            </g>
          ))}
          <text x={W - (industry.length * GAP_COL)} y={H - 8} fontSize={11} fill={MUTED}>
            {`pts vs ${base.label.toLowerCase()}`}
          </text>
          {rows.map((r, i) => {
            const cy = TOP + i * RH + 14;
            const values = all.map((s) => s.share(r));
            const lo = Math.min(...values);
            const hi = Math.max(...values);
            return (
              <g key={r.name}>
                <text x={0} y={cy + 5} fontSize={15} fill={INK}>{shortClass(r.name)}</text>
                <line x1={X(lo)} x2={X(hi)} y1={cy} y2={cy} stroke="#CFCAC0" strokeWidth={4} strokeLinecap="round" />
                {all.map((s) => (
                  <Dot key={s.key} x={X(s.share(r))} y={cy} color={s.color} hollow={s.hollow}
                    title={`${s.label}: ${s.share(r)}% (${fmt(s.count(r))} studies)`} />
                ))}
                {gaps(r).map((d, j) => (
                  <text key={industry[j].key} x={gapX(j)} y={cy + 5} fontSize={13} fontWeight={600} fill={gapColor(d)} textAnchor="middle"
                    style={{ fontFeatureSettings: '"tnum"' }}>
                    {gapText(d)}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
        </div>
      </div>
      {withAuthors && (
        <p className="mt-2 text-xs text-gray-600">
          Industry means corporate and industry-backed organisations. The numbers on the right are percentage points above (+) or below (−)
          government-only studies. Funding data is thin before 2014, so earlier industry ties come mostly from author affiliations.{' '}
          <Link href="/methods/industry-affiliations" className="underline">How affiliations are matched</Link>.
        </p>
      )}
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
          mention the chemical class. The number after a name is its studies; an amber dot before a name marks an industry-backed nonprofit.
        </>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] border-separate border-spacing-0.5">
          <thead>
            <tr>
              <th scope="col" className="w-[260px] pb-2 text-left align-bottom text-xs font-semibold text-gray-600">Funder (studies)</th>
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
                  <Link href={funderHref(f.name)} className="hover:underline">{f.name}</Link>{' '}
                  <span className="whitespace-nowrap font-mono text-xs font-normal text-gray-600">{f.studies}</span>
                </th>
                {classNames.map((c) => {
                  const count = f.classes[c] ?? 0;
                  const share = pct(count, f.studies);
                  const alpha = Math.min(1, share / 60);
                  return (
                    <td key={c} className="p-0">
                      <div
                        className="flex h-8 items-center justify-center rounded-[3px] font-mono text-xs"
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
      <ClassDumbbell classes={data.chemicalClasses} totals={data.totals} />
      <FunderHeatmap funders={funders} classNames={classNames} />
      {years.length > 1 && <FunderTimelines funders={funders.slice(0, 12)} years={years.map((y) => y.year)} />}
    </div>
  );
}
