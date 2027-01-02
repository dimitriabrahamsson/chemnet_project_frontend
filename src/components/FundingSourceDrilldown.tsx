'use client';

import { useState, useEffect, useMemo } from 'react';
import Navigation from '@/components/Navigation';
import FundingInsights from '@/components/FundingInsights';
import IndustryTiesOverview from '@/components/IndustryTiesOverview';
import { snapshotOrApi } from '@/services/api';
import { debugError } from '@/utils/logger';
import { getCategoryColor } from '@/constants/categories';
import { JOURNALS, journalNames, journalsLabel, yearRange } from '@/constants/coverage';
import HorizontalBars from '@/components/HorizontalBars';
import { ArrowLeft, BarChart3, ExternalLink, PieChart as PieIcon } from 'lucide-react';
import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer } from 'recharts';

interface FundingData {
  name: string;
  value: number;
  color: string;
  displayName: string;
  category?: string;
  fillOpacity?: number;
}

interface StudyItem {
  title: string;
  doi?: string | null;
  url?: string | null;
  year?: number | null;
  journal?: string | null;
}

interface FundingHierarchyResponse {
  success?: boolean;
  error?: string;
  mode?: string;
  categoriesData?: FundingData[];
  data?: FundingData[];
  overallTotal?: number;
  total?: number;
  drilldownData?: FundingData[];
  categoryTotal?: number;
  categoryDisplay?: string | null;
  studiesWithFunding?: number;
  studiesWithoutFunding?: number;
  studiesByCategory?: Record<string, number>;
}

interface FundingSourceStudiesResponse {
  success?: boolean;
  error?: string;
  studies?: StudyItem[];
  studyCount?: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: FundingData }>;
}

// The pie view keeps the biggest sources and groups the rest, so slices stay readable.
const PIE_TOP_N = 10;
const OTHER_KEY = '__other__';

const formatStudyTitle = (title: string) => {
  if (!title) return 'Untitled Study';

  const decoded = (() => {
    if (typeof document === 'undefined') {
      return title;
    }

    const textarea = document.createElement('textarea');
    textarea.innerHTML = title;
    return textarea.value;
  })();

  return decoded
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Untitled Study';
};

export default function FundingSourceDrilldown() {
  const [data, setData] = useState<FundingData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'pie' | 'bar'>('bar');
  const [totalStudies, setTotalStudies] = useState(0);
  const [studiesWithoutFunding, setStudiesWithoutFunding] = useState<number | null>(null);
  const [studiesByCategory, setStudiesByCategory] = useState<Record<string, number> | null>(null);
  // Studies with at least one funder in the selected category.
  const [categoryTotal, setCategoryTotal] = useState(0);
  // (study, funder) pairs in the selected category; the pie's slices add up to this.
  const [categoryMentions, setCategoryMentions] = useState(0);
  const [breadcrumb, setBreadcrumb] = useState<string | null>(null);
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [sourceStudies, setSourceStudies] = useState<StudyItem[]>([]);
  const [sourceStudyCount, setSourceStudyCount] = useState(0);
  const [loadingSourceStudies, setLoadingSourceStudies] = useState(false);
  const [sourceStudiesError, setSourceStudiesError] = useState<string>('');

  useEffect(() => {
    fetchData();
  }, [selectedCategory]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Saved copies first (services/snapshot.ts), so the chart shows at once.
      const primaryPath = selectedCategory
        ? `funding-hierarchy/?category=${selectedCategory.toLowerCase()}&top_n=20`
        : 'funding-stats/';
      let { ok, json } = await snapshotOrApi<FundingHierarchyResponse>(primaryPath);

      if (!ok && (!json || json?.error) && !selectedCategory) {
        ({ ok, json } = await snapshotOrApi<FundingHierarchyResponse>('funding-hierarchy/'));
      }

      if (json?.success) {
        if (json.mode === 'categories') {
          const categories = json.categoriesData || json.data || [];
          const perStudy = json.studiesByCategory;
          if (perStudy && typeof json.studiesWithFunding === 'number') {
            // Newer API: count studies, not funder mentions.
            setData(
              categories
                .map((row) => ({ ...row, color: getCategoryColor(row.name), value: perStudy[row.name] ?? 0 }))
                .filter((row) => row.value > 0)
                // The five funder types first, then funders not classified yet.
                .sort((a, b) => Number(a.name === 'Unknown') - Number(b.name === 'Unknown') || b.value - a.value),
            );
            setTotalStudies(json.studiesWithFunding);
            setStudiesWithoutFunding(json.studiesWithoutFunding ?? null);
            setStudiesByCategory(perStudy);
          } else {
            setData(categories.map((row) => ({ ...row, color: getCategoryColor(row.name) })));
            setTotalStudies(json.overallTotal || json.total || 0);
            setStudiesWithoutFunding(null);
            setStudiesByCategory(null);
          }
          setCategoryTotal(0);
          setCategoryMentions(0);
          setBreadcrumb(null);
          setSelectedSource(null);
          setSourceStudies([]);
          setSourceStudyCount(0);
          setSourceStudiesError('');
        } else if (json.mode === 'drilldown') {
          setData((json.drilldownData || []).map((row) => ({
            ...row,
            color: row.category ? getCategoryColor(row.category) : row.color,
          })));
          const mentions = json.categoryTotal || 0;
          const categoryStudies = selectedCategory ? studiesByCategory?.[selectedCategory] : undefined;
          setCategoryTotal(categoryStudies ?? mentions);
          setCategoryMentions(mentions);
          setBreadcrumb(json.categoryDisplay || null);
          setSelectedSource(null);
          setSourceStudies([]);
          setSourceStudyCount(0);
          setSourceStudiesError('');
        }
      }
    } catch (error) {
      debugError('Error fetching funding data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSourceStudies = async (sourceName: string) => {
    setLoadingSourceStudies(true);
    setSourceStudiesError('');
    try {
      const { ok, json } = await snapshotOrApi<FundingSourceStudiesResponse>(
        `funding-source-studies/?source=${sourceName}&limit=200`,
        { source: sourceName, limit: 200 },
      );

      if (!ok || !json?.success) {
        setSourceStudies([]);
        setSourceStudyCount(0);
        setSourceStudiesError(json?.error || 'Failed to load study names for this funding source.');
        return;
      }

      setSelectedSource(sourceName);
      setSourceStudies(Array.isArray(json.studies) ? json.studies : []);
      setSourceStudyCount(Number(json.studyCount) || 0);
    } catch (error) {
      debugError('Error loading studies for funding source:', error);
      setSourceStudies([]);
      setSourceStudyCount(0);
      setSourceStudiesError('Failed to load study names for this funding source.');
    } finally {
      setLoadingSourceStudies(false);
    }
  };

  const showPie = Boolean(selectedCategory) && viewMode === 'pie';

  const pieData = useMemo<FundingData[]>(() => {
    const top = data.slice(0, PIE_TOP_N).map((row, index) => ({
      ...row,
      // Same hue as the category, fading with rank so neighbouring slices differ.
      fillOpacity: 1 - (0.65 * index) / Math.max(PIE_TOP_N - 1, 1),
    }));
    const shown = top.reduce((sum, row) => sum + row.value, 0);
    const rest = Math.max(categoryMentions - shown, 0);
    if (rest > 0) {
      top.push({
        name: OTHER_KEY,
        value: rest,
        color: '#C9CDD3',
        displayName: 'All other sources',
        fillOpacity: 1,
      });
    }
    return top;
  }, [data, categoryMentions]);

  const pieTotal = pieData.reduce((sum, row) => sum + row.value, 0);

  const handleSliceClick = (entry?: FundingData) => {
    if (!entry?.name || entry.name === OTHER_KEY) {
      return;
    }

    if (!selectedCategory) {
      setSelectedCategory(entry.name);
      return;
    }

    fetchSourceStudies(entry.name);
  };

  const handleBackClick = () => {
    setSelectedCategory(null);
    setSelectedSource(null);
    setSourceStudies([]);
    setSourceStudyCount(0);
    setSourceStudiesError('');
  };

  const CustomTooltip = ({ active, payload }: CustomTooltipProps) => {
    if (active && payload && payload[0]) {
      const payloadData = payload[0].payload;
      if (showPie) {
        const share = pieTotal > 0 ? ((payloadData.value / pieTotal) * 100).toFixed(1) : '0';
        return (
          <div className="rounded-md border border-gray-200 bg-white px-3 py-2 shadow-md">
            <p className="font-semibold text-ink">{payloadData.displayName}</p>
            <p className="text-sm text-gray-700">Studies: {payloadData.value.toLocaleString()}</p>
            <p className="text-xs text-gray-600">{share}% of this category&apos;s funder listings</p>
          </div>
        );
      }
      const total = selectedCategory ? categoryTotal : totalStudies;
      const percentage = total > 0 ? ((payloadData.value / total) * 100).toFixed(1) : '0';
      return (
        <div className="rounded-md border border-gray-200 bg-white px-3 py-2 shadow-md">
          <p className="font-semibold text-ink">{payloadData.displayName}</p>
          <p className="text-sm text-gray-700">Studies: {payloadData.value.toLocaleString()}</p>
          <p className="text-xs text-gray-600">
            {percentage}% of {selectedCategory ? 'studies in this category' : 'studies with funding information'}
          </p>
        </div>
      );
    }
    return null;
  };

  const percentBase = selectedCategory ? categoryTotal : totalStudies;
  const leader = data[0];
  const leaderShare = leader && totalStudies > 0 ? Math.round((leader.value / totalStudies) * 100) : 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      {/* Same breathing room as the homepage hero. */}
      <div className="mx-auto max-w-7xl px-4 pt-16 pb-10 sm:pt-22">
        <header className="mb-14 max-w-3xl">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-accent">Data charts</p>
          <h1 className="font-display text-4xl leading-tight text-ink sm:text-5xl">Who pays for chemistry research?</h1>
          <p className="mt-3 text-lg leading-relaxed text-gray-600">
            {studiesByCategory ? (
              <>
                <span className="font-mono font-semibold text-ink">{totalStudies.toLocaleString()}</span> studies list at least one funder
                {studiesWithoutFunding ? (
                  <>
                    ; <span className="font-mono">{studiesWithoutFunding.toLocaleString()}</span> more list none
                  </>
                ) : null}
                . Studies from {JOURNALS.length <= 3 ? journalNames('short') : journalsLabel()}, {yearRange()}.
              </>
            ) : (
              <>
                <span className="font-mono font-semibold text-ink">{totalStudies.toLocaleString()}</span> funder listings.
              </>
            )}
          </p>
        </header>

        <div className="mb-14 space-y-6">
          <IndustryTiesOverview />
          <FundingInsights />
        </div>

        <div className="mb-6">
          <h2 className="font-display text-3xl text-ink">All funders, by type</h2>
          <p className="mt-2 max-w-3xl text-base text-gray-600">
            Government, university and foundation funders as well as industry: how many studies name each type, and the biggest
            funders of each.
          </p>
        </div>
        <section id="funder-types" className="scroll-mt-20 rounded-lg border border-gray-200 bg-white p-5 sm:p-7" aria-labelledby="funder-types-heading">
          {selectedCategory ? (
            <>
              <button
                type="button"
                onClick={handleBackClick}
                className="mb-4 inline-flex min-h-[40px] items-center gap-1.5 rounded px-2 -ml-2 text-sm font-medium text-accent hover:bg-gray-100"
              >
                <ArrowLeft size={16} aria-hidden="true" /> All funder types
              </button>
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-accent">{breadcrumb}</p>
              <h2 id="funder-types-heading" className="font-display text-2xl font-semibold leading-tight text-ink sm:text-[26px]">
                The biggest {(breadcrumb ?? '').toLowerCase()} funders
              </h2>
              <p className="mb-5 mt-2 max-w-3xl text-sm leading-relaxed text-gray-600">
                <span className="font-mono">{categoryTotal.toLocaleString()}</span> studies name a funder of this type.{' '}
                {showPie
                  ? 'Each slice is one funder’s share of this type’s funder listings; the gray slice groups all the rest.'
                  : 'Each bar counts the studies that list that funder.'}{' '}
                Choose a funder to see its studies.
              </p>
              <div className="mb-5 inline-flex rounded-md border border-gray-300 bg-white p-0.5" role="group" aria-label="Chart type">
                {([
                  ['bar', 'Bars', BarChart3],
                  ['pie', 'Pie', PieIcon],
                ] as const).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={viewMode === value}
                    onClick={() => setViewMode(value)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded px-3 text-sm font-medium ${
                      viewMode === value ? 'bg-ink text-white' : 'text-ink hover:bg-gray-100'
                    }`}
                  >
                    <Icon size={15} aria-hidden="true" /> {label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-accent">Funder types</p>
              <h2 id="funder-types-heading" className="font-display text-2xl font-semibold leading-tight text-ink sm:text-[26px]">
                {leader && studiesByCategory
                  ? `${leaderShare} in every 100 funded studies name a ${(leader.displayName || leader.name).toLowerCase()} funder`
                  : 'Funded studies by type of funder'}
              </h2>
              <p className="mb-5 mt-2 max-w-3xl text-sm leading-relaxed text-gray-600">
                Each bar counts the studies with at least one funder of that type. Many studies have funders of more than one type,
                so the shares add up to more than 100%. The first five bars are the five funder types; the gray bar after them
                counts studies with a funder we have not classified yet, which is not a sixth type. Choose a type to see its
                biggest funders.
              </p>
            </>
          )}

          {loading ? (
            <p className="py-12 text-center text-gray-500">Loading funding breakdown…</p>
          ) : data.length === 0 ? (
            <p className="py-12 text-center text-gray-600">No data available. The server may be starting up; try again in a minute.</p>
          ) : showPie ? (
            <ResponsiveContainer width="100%" height={460}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="35%"
                  cy="50%"
                  outerRadius={170}
                  stroke="#ffffff"
                  strokeWidth={2}
                  dataKey="value"
                  nameKey="displayName"
                  animationDuration={500}
                >
                  {pieData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.color}
                      fillOpacity={entry.fillOpacity}
                      onClick={() => handleSliceClick(entry)}
                      style={{ cursor: entry.name === OTHER_KEY ? 'default' : 'pointer' }}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  layout="vertical"
                  align="right"
                  verticalAlign="middle"
                  content={() => (
                    <ul className="max-w-[320px] space-y-1.5 text-sm text-ink">
                      {pieData.map((row) => (
                        <li key={row.name} className="flex items-start gap-2 leading-snug">
                          <span
                            className="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm"
                            style={{ backgroundColor: row.color, opacity: row.fillOpacity }}
                          />
                          <span>{row.displayName}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <HorizontalBars
              rows={data.map((row) => ({
                key: row.name,
                label: row.displayName || row.name,
                value: row.value,
                color: row.color,
                selected: selectedSource === row.name,
              }))}
              total={percentBase}
              shareLabel={selectedCategory ? 'of this type’s studies' : 'of funded studies'}
              onSelect={(key) => handleSliceClick(data.find((row) => row.name === key))}
              actionLabel={selectedCategory ? 'See studies' : 'See funders'}
            />
          )}
        </section>

        {selectedCategory && (
          <section className="mt-6 rounded-lg border border-gray-200 bg-white p-5 sm:p-7" aria-live="polite">
            <h2 className="font-display text-2xl font-semibold leading-tight text-ink">
              {selectedSource ? `Studies funded by ${selectedSource}` : 'Studies'}
            </h2>
            <p className="mb-4 mt-2 text-sm text-gray-600">
              {selectedSource
                ? `Showing ${sourceStudies.length.toLocaleString()} of ${sourceStudyCount.toLocaleString()} studies.`
                : 'Choose a funder above to list its studies here.'}
            </p>

            {loadingSourceStudies ? (
              <p className="text-gray-500">Loading studies…</p>
            ) : sourceStudiesError ? (
              <p className="text-red-700">{sourceStudiesError}</p>
            ) : selectedSource && sourceStudies.length === 0 ? (
              <p className="text-gray-600">No study titles found for this funder.</p>
            ) : selectedSource ? (
              <ul className="max-h-[28rem] divide-y divide-gray-200 overflow-y-auto rounded-md border border-gray-200">
                {sourceStudies.map((study, index) => {
                  const cleanTitle = formatStudyTitle(study.title || 'Untitled Study');
                  const key = `${study.doi || cleanTitle}-${index}`;
                  const href = study.url || (study.doi ? `https://doi.org/${study.doi}` : null);
                  return (
                    <li key={key} className="px-4 py-3">
                      <p className="break-words font-medium leading-relaxed text-ink">{cleanTitle}</p>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                        {study.year ? <span className="font-mono">{study.year}</span> : null}
                        {study.journal && JOURNALS.length > 1 ? <span className="italic">{study.journal}</span> : null}
                        {study.doi ? <span className="break-all">DOI {study.doi}</span> : null}
                        {href ? (
                          <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
                            Open study <ExternalLink size={13} aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
        )}

      </div>
    </div>
  );
}
