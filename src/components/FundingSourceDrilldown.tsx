'use client';

import { useState, useEffect, useMemo } from 'react';
import Navigation from '@/components/Navigation';
import FundingInsights from '@/components/FundingInsights';
import IndustryTiesOverview from '@/components/IndustryTiesOverview';
import { buildApiUrl } from '@/services/api';
import { debugError } from '@/utils/logger';
import { getCategoryColor } from '@/constants/categories';
import {
  PieChart,
  Pie,
  Cell,
  Legend,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from 'recharts';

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

interface CustomXAxisTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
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
  const [hoveredAxisLabel, setHoveredAxisLabel] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    fetchData();
  }, [selectedCategory]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const primaryUrl = selectedCategory
        ? buildApiUrl(`/funding-hierarchy/?category=${selectedCategory.toLowerCase()}&top_n=20`)
        : buildApiUrl('/funding-stats/');

      const fallbackUrl = !selectedCategory ? buildApiUrl('/funding-hierarchy/') : null;

      let response = await fetch(primaryUrl);
      let json: FundingHierarchyResponse | null = null;

      try {
        json = await response.json() as FundingHierarchyResponse;
      } catch {
        json = null;
      }

      if (!response.ok && (!json || json?.error) && fallbackUrl) {
        response = await fetch(fallbackUrl);
        try {
          json = await response.json() as FundingHierarchyResponse;
        } catch {
          json = null;
        }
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
                .sort((a, b) => b.value - a.value),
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
      const url = buildApiUrl(`/funding-source-studies/?source=${encodeURIComponent(sourceName)}&limit=200`);
      const response = await fetch(url);
      const json = await response.json() as FundingSourceStudiesResponse;

      if (!response.ok || !json?.success) {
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
    setHoveredAxisLabel(null);
  };

  const formatAxisLabel = (value: string) => {
    if (!value) return value;
    return value.length > 18 ? `${value.slice(0, 18)}…` : value;
  };

  const CustomXAxisTick = ({ x = 0, y = 0, payload }: CustomXAxisTickProps) => {
    const fullLabel = String(payload?.value ?? '');
    const shortLabel = formatAxisLabel(fullLabel);

    return (
      <g transform={`translate(${x},${y})`}>
        <text
          x={0}
          y={0}
          dy={10}
          textAnchor="end"
          fill="#3A4458"
          fontSize={11}
          transform="rotate(-45)"
          style={{ cursor: 'pointer' }}
          onMouseEnter={(event) => setHoveredAxisLabel({ text: fullLabel, x: event.clientX, y: event.clientY })}
          onMouseMove={(event) => setHoveredAxisLabel({ text: fullLabel, x: event.clientX, y: event.clientY })}
          onMouseLeave={() => setHoveredAxisLabel(null)}
        >
          {shortLabel}
        </text>
      </g>
    );
  };

  const CustomTooltip = ({ active, payload }: CustomTooltipProps) => {
    if (active && payload && payload[0]) {
      const payloadData = payload[0].payload;
      if (showPie) {
        const share = pieTotal > 0 ? ((payloadData.value / pieTotal) * 100).toFixed(1) : '0';
        return (
          <div className="bg-white p-3 border border-gray-300 rounded-lg shadow-lg">
            <p className="font-bold text-gray-900">{payloadData.displayName}</p>
            <p className="text-sm text-gray-700">Studies: {payloadData.value.toLocaleString()}</p>
            <p className="text-xs text-gray-600">{share}% of this category&apos;s funder listings</p>
          </div>
        );
      }
      const total = selectedCategory ? categoryTotal : totalStudies;
      const percentage = total > 0 ? ((payloadData.value / total) * 100).toFixed(1) : '0';
      return (
        <div className="bg-white p-3 border border-gray-300 rounded-lg shadow-lg">
          <p className="font-bold text-gray-900">{payloadData.displayName}</p>
          <p className="text-sm text-gray-700">Studies: {payloadData.value.toLocaleString()}</p>
          <p className="text-xs text-gray-600">
            {percentage}% of {selectedCategory ? 'studies in this category' : 'studies with funding information'}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-ink mb-3">Funding Source Analysis</h1>
          <p className="text-xl text-gray-600">
            {selectedCategory ? (
              <>
                <span className="font-semibold text-gray-800">{breadcrumb}</span>
                {studiesByCategory ? ' funded studies:' : ' funder listings:'}
                <span className="font-bold text-lg ml-2 text-gray-900">{categoryTotal.toLocaleString()}</span>
              </>
            ) : (
              <>
                {studiesByCategory ? 'Studies with funding information:' : 'Funder listings:'}{' '}
                <span className="font-bold text-lg text-gray-900">{totalStudies.toLocaleString()}</span>
              </>
            )}
          </p>
          {!selectedCategory && studiesWithoutFunding ? (
            <p className="mt-1 text-sm text-gray-500">
              {studiesWithoutFunding.toLocaleString()} more studies list no funder.
            </p>
          ) : null}
        </div>

        <div className="mb-6 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-wide text-sky-700">Chart Summary</p>
          <p className="mt-2 text-base text-sky-950">
            {selectedCategory
              ? 'Each bar counts the studies that list that funder. Click a bar or table row to see its studies.'
              : 'Each bar counts the studies with at least one funder of that type. Many studies have funders of more than one type, so the percentages add up to more than 100%. Click a bar or table row to see the biggest funders of that type.'}
          </p>
        </div>

        {selectedCategory && (
          <div className="mb-6 flex items-center gap-4">
            <button
              onClick={handleBackClick}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              ← Back to Categories
            </button>
            <span className="text-gray-700 font-semibold">Showing: {breadcrumb}</span>
          </div>
        )}

        {selectedCategory && (
          <div className="mb-6 flex gap-4">
            <button
              onClick={() => setViewMode('bar')}
              className={`px-6 py-2 rounded-lg font-semibold transition-all ${
                viewMode === 'bar'
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'bg-white text-gray-700 border border-gray-300'
              }`}
            >
              Bar Chart
            </button>
            <button
              onClick={() => setViewMode('pie')}
              className={`px-6 py-2 rounded-lg font-semibold transition-all ${
                viewMode === 'pie'
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'bg-white text-gray-700 border border-gray-300'
              }`}
            >
              Pie Chart
            </button>
          </div>
        )}

        <div className="bg-white rounded-lg shadow-lg p-6 mb-8 relative">
          {hoveredAxisLabel && (
            <div
              className="pointer-events-none fixed z-50 max-w-xs rounded-md border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 shadow-lg"
              style={{ left: hoveredAxisLabel.x + 12, top: hoveredAxisLabel.y + 12 }}
            >
              {hoveredAxisLabel.text}
            </div>
          )}

          {loading ? (
            <div className="text-center py-12 text-gray-500">Loading funding breakdown...</div>
          ) : data.length === 0 ? (
            <div className="text-center py-12 text-gray-500 text-lg">No data available</div>
          ) : showPie ? (
            <ResponsiveContainer width="100%" height={500}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="40%"
                  cy="50%"
                  outerRadius={170}
                  stroke="#ffffff"
                  strokeWidth={2}
                  dataKey="value"
                  nameKey="displayName"
                  animationBegin={0}
                  animationDuration={800}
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
                    <ul className="space-y-1 text-xs text-gray-800">
                      {pieData.map((row) => (
                        <li key={row.name} className="flex items-center gap-2">
                          <span
                            className="inline-block h-3 w-3 shrink-0 rounded-sm"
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
            <ResponsiveContainer width="100%" height={480}>
              <BarChart data={data} margin={{ top: 20, right: 20, bottom: 10, left: 20 }}>
                <XAxis
                  dataKey="displayName"
                  height={140}
                  interval={0}
                  tick={<CustomXAxisTick />}
                />
                <YAxis tick={{ fontSize: 11, fill: '#3A4458' }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="value"
                  radius={[6, 6, 0, 0]}
                  style={{ cursor: 'pointer' }}
                  maxBarSize={30}
                >
                  {data.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.color}
                      onClick={() => handleSliceClick(entry)}
                      style={{ cursor: 'pointer' }}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-100 border-b border-gray-300">
              <tr>
                <th className="px-6 py-3 text-left font-semibold text-gray-700">{selectedCategory ? 'Funding Source' : 'Category'}</th>
                <th className="px-6 py-3 text-right font-semibold text-gray-700">Studies</th>
                <th className="px-6 py-3 text-right font-semibold text-gray-700">Percentage</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, idx) => {
                const total = selectedCategory ? categoryTotal : totalStudies;
                const percentage = total > 0 ? ((row.value / total) * 100).toFixed(1) : '0';
                return (
                  <tr
                    key={idx}
                    className="border-b border-gray-200 hover:bg-gray-50 transition"
                    onClick={() => handleSliceClick(row)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-4 h-4 rounded" style={{ backgroundColor: row.color }}></div>
                        <span className="font-medium text-gray-900">{row.displayName}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-right text-gray-700">{row.value.toLocaleString()}</td>
                    <td className="px-6 py-3 text-right font-semibold text-gray-900">{percentage}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {selectedCategory && (
          <div className="mt-8 bg-white rounded-lg shadow-lg border border-gray-200 p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {selectedSource ? `Studies Funded By ${selectedSource}` : 'Select A Funding Source'}
            </h2>
            <p className="text-sm text-gray-600 mb-4">
              {selectedSource
                ? `Showing ${sourceStudies.length} of ${sourceStudyCount.toLocaleString()} matched studies.`
                : 'Click a funding source bar, pie segment, or table row above to view study titles.'}
            </p>

            {loadingSourceStudies ? (
              <div className="text-gray-500">Loading studies...</div>
            ) : sourceStudiesError ? (
              <div className="text-red-600">{sourceStudiesError}</div>
            ) : selectedSource && sourceStudies.length === 0 ? (
              <div className="text-gray-500">No study names found for this funding source.</div>
            ) : selectedSource ? (
              <div className="max-h-96 overflow-y-auto border border-gray-200 rounded-md">
                <ul className="divide-y divide-gray-200">
                  {sourceStudies.map((study, index) => {
                    const cleanTitle = formatStudyTitle(study.title || 'Untitled Study');
                    const key = `${study.doi || cleanTitle}-${index}`;
                    const href = study.url || (study.doi ? `https://doi.org/${study.doi}` : null);
                    return (
                      <li key={key} className="p-4">
                        <p className="font-medium text-gray-900 leading-relaxed break-words">{cleanTitle}</p>
                        <div className="mt-2 text-sm text-gray-600 flex flex-wrap gap-4">
                          {study.year ? <span>Year: {study.year}</span> : null}
                          {study.doi ? <span>DOI: {study.doi}</span> : null}
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 font-medium"
                            >
                              Open Study
                            </a>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>
        )}

        {!selectedCategory && (
          <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
            <p className="text-blue-900 font-semibold mb-2">How to use</p>
            <ul className="text-blue-800 text-sm space-y-1">
              <li>• Click a bar or table row to drill down into that category</li>
              <li>• See the top 20 funding sources within each category</li>
              <li>• In a category, the pie view shows the top 10 sources and groups the rest as &quot;All other sources&quot;</li>
              <li>• Use the &quot;Back to Categories&quot; button to return to the overview</li>
            </ul>
          </div>
        )}

        {!selectedCategory && (
          <div className="mt-12">
            <FundingInsights />
            <div className="mt-8">
              <IndustryTiesOverview />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
