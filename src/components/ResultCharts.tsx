'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ResponsiveContainer, Sankey, Tooltip } from 'recharts';
import { BarChart3, GitFork, Network, Share2 } from 'lucide-react';
import { formatCategoryDisplayName, getCategoryColor } from '@/constants/categories';
import { ConnectionItem, displayName } from '@/utils/parseConnections';
import { INDUSTRY_GROUPS } from '@/constants/industryGroups';

const CATEGORY_ORDER = ['Government', 'University', 'Foundation', 'Company', 'Industry Nonprofit', 'Unknown'];
// Bars for anything that is not a funder (chemicals, institutions, people): a neutral slate,
// so navy keeps meaning Government.
const DEFAULT_COLOR = '#6B7789';

type View = 'ranked' | 'flow' | 'network' | 'detailed';

export interface ResultChartsProps {
  items: ConnectionItem[];
  /** What was searched, e.g. "yale university". */
  centerLabel: string;
  /** Plural noun for the items, e.g. "funders" or "chemicals". */
  itemNoun: string;
  /** Link to search an item on its own page. */
  linkFor?: (item: ConnectionItem) => string | undefined;
  /** The original interactive graph, shown in its own tab. */
  detailedGraph: React.ReactNode;
  /** Told whether the detailed graph tab is open, so its loading prompt waits until then. */
  onDetailedVisibleChange?: (visible: boolean) => void;
  /** Split each ranked bar by the studies' industry ties. */
  highlightTies?: boolean;
  /** Replaces the ranked chart's title and note. */
  rankedTitle?: string;
  rankedNote?: string;
  /** How many items there are in all, when `items` holds only the top ones. */
  totalItems?: number;
}

export default function ResultCharts({ items, centerLabel, itemNoun, linkFor, detailedGraph, onDetailedVisibleChange, highlightTies = false, rankedTitle, rankedNote, totalItems }: ResultChartsProps) {
  const [view, setView] = useState<View>('ranked');

  useEffect(() => {
    onDetailedVisibleChange?.(view === 'detailed');
  }, [view, onDetailedVisibleChange]);
  useEffect(() => () => onDetailedVisibleChange?.(false), [onDetailedVisibleChange]);

  const tabs: Array<{ id: View; label: string; icon: React.ReactNode; show: boolean }> = [
    { id: 'ranked', label: 'Ranked chart', icon: <BarChart3 size={16} />, show: true },
    { id: 'flow', label: 'Flow', icon: <GitFork size={16} className="rotate-90" />, show: true },
    { id: 'network', label: 'Network', icon: <Share2 size={16} />, show: true },
    { id: 'detailed', label: 'Detailed graph', icon: <Network size={16} />, show: true },
  ];

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Result views" className="flex flex-wrap gap-2">
        {tabs.filter((tab) => tab.show).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={view === tab.id}
            onClick={() => setView(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full border text-sm font-medium transition-colors ${
              view === tab.id
                ? 'bg-gray-900 text-white border-gray-900'
                : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {items.length === 0 && view !== 'detailed' ? (
        <p className="text-gray-600 py-8 text-center">No {itemNoun} found for this search.</p>
      ) : (
        <>
          {view === 'ranked' && (
            <RankedChart
              items={items}
              centerLabel={centerLabel}
              itemNoun={itemNoun}
              linkFor={linkFor}
              highlightTies={highlightTies && items.some((item) => item.ties)}
              title={rankedTitle}
              note={rankedNote}
              totalItems={totalItems}
            />
          )}
          {view === 'flow' && <FlowChart items={items} centerLabel={centerLabel} itemNoun={itemNoun} />}
          {view === 'network' && (
            <TidyNetwork items={items} centerLabel={centerLabel} itemNoun={itemNoun} linkFor={linkFor} />
          )}
        </>
      )}
      {view === 'detailed' && detailedGraph}
    </div>
  );
}

function CategoryLegend({ items }: { items: ConnectionItem[] }) {
  const present = CATEGORY_ORDER.filter((category) => items.some((item) => item.category === category));
  if (present.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-700">
      {present.map((category) => (
        <span key={category} className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-sm" style={{ background: getCategoryColor(category) }} />
          {formatCategoryDisplayName(category)}
        </span>
      ))}
    </div>
  );
}

function ItemName({ item, linkFor }: { item: ConnectionItem; linkFor?: (item: ConnectionItem) => string | undefined }) {
  const href = linkFor?.(item);
  const label = displayName(item.name);
  if (!href) return <span title={label}>{label}</span>;
  return (
    <Link href={href} title={`Search for ${label}`} className="hover:text-blue-700 hover:underline">
      {label}
    </Link>
  );
}

/** Split a label into lines of at most `max` characters, breaking at spaces (never cutting words short). */
export function wrapLines(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  text.split(/\s+/).filter(Boolean).forEach((word) => {
    if (line && line.length + 1 + word.length > max) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  });
  if (line) lines.push(line);
  return lines.length ? lines : [text];
}

/* ------------------------------------------------------------------ */
/* Ranked bar chart                                                    */
/* ------------------------------------------------------------------ */

function RankedChart({
  items,
  centerLabel,
  itemNoun,
  linkFor,
  highlightTies = false,
  title,
  note,
  totalItems,
}: {
  items: ConnectionItem[];
  centerLabel: string;
  itemNoun: string;
  linkFor?: (item: ConnectionItem) => string | undefined;
  highlightTies?: boolean;
  title?: string;
  note?: string;
  totalItems?: number;
}) {
  const [showAll, setShowAll] = useState(false);
  // The server sends the top items only; count them all where it says how many there are.
  const allCount = Math.max(totalItems ?? 0, items.length);
  const hasCategories = items.some((item) => item.category);
  const isFunders = hasCategories && itemNoun === 'funders';
  const shown = showAll ? items : items.slice(0, 20);
  const max = items[0]?.count || 1;

  const totals = useMemo(() => {
    const byCategory: Record<string, { count: number; funders: number }> = {};
    let all = 0;
    items.forEach((item) => {
      const category = item.category || 'Unknown';
      byCategory[category] = byCategory[category] || { count: 0, funders: 0 };
      byCategory[category].count += item.count;
      byCategory[category].funders += 1;
      all += item.count;
    });
    return { byCategory, all };
  }, [items]);

  const pct = (value: number) => {
    if (!totals.all) return '0%';
    const share = (value / totals.all) * 100;
    return share > 0 && share < 1 ? `${share.toFixed(1)}%` : `${Math.round(share)}%`;
  };
  const industryCount = (totals.byCategory.Company?.count || 0) + (totals.byCategory['Industry Nonprofit']?.count || 0);
  const companies = totals.byCategory.Company?.funders || 0;
  const industryNonprofits = totals.byCategory['Industry Nonprofit']?.funders || 0;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">
          {title ?? (
            <>
              {isFunders ? 'Who funds the studies of ' : `Top ${itemNoun} in the studies of `}
              {displayName(centerLabel)}
            </>
          )}
        </h3>
        <p className="text-sm text-gray-600">
          {note ?? `Each bar is the number of studies that mention it, among studies that also mention ${displayName(centerLabel)}.`}
        </p>
      </div>

      {isFunders && (
        <div className="grid sm:grid-cols-3 gap-3">
          <Stat value={allCount.toLocaleString()} label={`distinct ${itemNoun}`} />
          <Stat
            value={pct(totals.byCategory.Government?.count || 0)}
            label="of funding acknowledgments are from government"
          />
          <Stat
            value={pct(industryCount)}
            label={`from industry (${companies} corporate, ${industryNonprofits} industry-backed ${companies + industryNonprofits === 1 ? 'funder' : 'funders'})`}
            highlight
          />
        </div>
      )}

      {highlightTies ? <TieLegend /> : <CategoryLegend items={items} />}

      <ul className="space-y-1.5">
        {shown.map((item) => (
          <li key={`${item.name}-${item.category}`} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_3rem] sm:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_3rem] items-center gap-x-3 gap-y-0.5 text-sm">
            <span className="text-right text-gray-800 break-words leading-snug">
              <ItemName item={item} linkFor={linkFor} />
            </span>
            <span className="h-4 bg-gray-100 rounded-xs overflow-hidden">
              {highlightTies && item.ties ? (
                <TieBar item={item} width={Math.max(1.5, (item.count / max) * 100)} />
              ) : (
                <span
                  className="block h-full rounded-xs"
                  style={{
                    width: `${Math.max(1.5, (item.count / max) * 100)}%`,
                    background: item.category ? getCategoryColor(item.category) : DEFAULT_COLOR,
                  }}
                  title={item.category ? formatCategoryDisplayName(item.category) : undefined}
                />
              )}
            </span>
            <span className="tabular-nums text-gray-700">{item.count}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {items.length > 20 && (
          <button type="button" onClick={() => setShowAll((value) => !value)} className="font-medium text-blue-600 hover:text-blue-800">
            {showAll
              ? 'Show top 20 only'
              : allCount > items.length
                ? `Show the top ${items.length} of ${allCount.toLocaleString()} ${itemNoun}`
                : `Show all ${items.length} ${itemNoun}`}
          </button>
        )}
        {linkFor && <span className="text-gray-500">Click a name to search for it.</span>}
      </div>
    </div>
  );
}

/** One bar split into studies with both ties, an industry funder only, an industry author only, and neither. */
function TieBar({ item, width }: { item: ConnectionItem; width: number }) {
  const ties = item.ties!;
  const neither = Math.max(0, item.count - ties.both - ties.funded - ties.authored);
  const parts: Array<[string, number, string]> = [
    [INDUSTRY_GROUPS[0].color, ties.both, INDUSTRY_GROUPS[0].label],
    [INDUSTRY_GROUPS[1].color, ties.funded, INDUSTRY_GROUPS[1].label],
    [INDUSTRY_GROUPS[2].color, ties.authored, INDUSTRY_GROUPS[2].label],
    [INDUSTRY_GROUPS[3].color, neither, 'No industry tie found'],
  ];
  const tied = ties.both + ties.funded + ties.authored;
  return (
    <span
      className="flex h-full overflow-hidden rounded-xs"
      style={{ width: `${width}%` }}
      title={`${tied} of ${item.count} ${item.count === 1 ? 'study' : 'studies'} with an industry tie`}
    >
      {parts.map(([color, value, label]) =>
        value > 0 ? <span key={label} className="block h-full" style={{ width: `${(value / item.count) * 100}%`, background: color }} /> : null,
      )}
    </span>
  );
}

function TieLegend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-700">
      {INDUSTRY_GROUPS.map((group) => (
        <span key={group.key} className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-sm" style={{ background: group.color }} />
          {group.key === 'neither' ? 'No industry tie found' : group.label}
        </span>
      ))}
    </div>
  );
}

function Stat({ value, label, highlight = false }: { value: string; label: string; highlight?: boolean }) {
  return (
    <div className={`rounded-lg border px-4 py-3 ${highlight ? 'border-blue-300 bg-blue-50' : 'border-gray-200'}`}>
      <div className={`text-2xl font-bold ${highlight ? 'text-blue-700' : 'text-gray-900'}`}>{value}</div>
      <div className="text-sm text-gray-600">{label}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Flow (Sankey): category -> funder -> searched entity                */
/* ------------------------------------------------------------------ */

const FLOW_LABEL_CHARS = 34;

const labelLines = (text: string, max: number) => wrapLines(text, max);

interface FlowNode {
  name: string;
  color: string;
}

function FlowChart({ items, centerLabel, itemNoun }: { items: ConnectionItem[]; centerLabel: string; itemNoun: string }) {
  const hasCategories = items.some((item) => item.category);
  const data = useMemo(() => {
    if (!hasCategories) {
      // No types to group by: the biggest items flow straight into the searched entity.
      const top = items.slice(0, 15);
      const rest = items.slice(15);
      const nodes: FlowNode[] = top.map((item) => ({ name: displayName(item.name), color: DEFAULT_COLOR }));
      const values = top.map((item) => item.count);
      if (rest.length > 0) {
        nodes.push({ name: `${rest.length} other ${itemNoun}`, color: '#A39E95' });
        values.push(rest.reduce((sum, item) => sum + item.count, 0));
      }
      const center = nodes.length;
      nodes.push({ name: displayName(centerLabel), color: '#14213D' });
      return { nodes, links: values.map((value, index) => ({ source: index, target: center, value })) };
    }
    const categories = CATEGORY_ORDER.filter((category) => items.some((item) => (item.category || 'Unknown') === category));
    const top = items.slice(0, 12);
    const nodes: FlowNode[] = [];
    const links: Array<{ source: number; target: number; value: number }> = [];
    const nodeIndex = (name: string, color: string) => {
      nodes.push({ name, color });
      return nodes.length - 1;
    };

    const categoryIndex: Record<string, number> = {};
    categories.forEach((category) => {
      categoryIndex[category] = nodeIndex(formatCategoryDisplayName(category), getCategoryColor(category));
    });
    const middle: Array<{ index: number; category: string; value: number }> = [];
    top.forEach((item) => {
      const category = item.category || 'Unknown';
      middle.push({ index: nodeIndex(displayName(item.name), getCategoryColor(category)), category, value: item.count });
    });
    categories.forEach((category) => {
      const rest = items
        .filter((item) => (item.category || 'Unknown') === category && !top.includes(item))
        .reduce((sum, item) => sum + item.count, 0);
      const restCount = items.filter((item) => (item.category || 'Unknown') === category && !top.includes(item)).length;
      if (rest > 0) {
        middle.push({
          index: nodeIndex(`${restCount} other ${formatCategoryDisplayName(category).toLowerCase()}`, getCategoryColor(category)),
          category,
          value: rest,
        });
      }
    });
    const center = nodeIndex(displayName(centerLabel), '#14213D');
    middle.forEach(({ index, category, value }) => {
      links.push({ source: categoryIndex[category], target: index, value });
      links.push({ source: index, target: center, value });
    });
    return { nodes, links };
  }, [items, centerLabel, itemNoun, hasCategories]);

  const lineCount = data.nodes.reduce((sum, node) => sum + wrapLines(node.name, FLOW_LABEL_CHARS).length, 0);
  const height = Math.max(420, Math.min(1100, lineCount * 20 + data.nodes.length * 12));

  return (
    <div className="space-y-2">
      <div>
        {hasCategories ? (
          <>
            <h3 className="text-lg font-semibold text-gray-900">
              {itemNoun === 'funders' ? 'Where the funding comes from' : `How the ${itemNoun} break down by type`}
            </h3>
            <p className="text-sm text-gray-600">
              Left: type of {itemNoun}. Middle: the 12 biggest {itemNoun}, with the rest grouped by type. Band width is the number of studies.
            </p>
          </>
        ) : (
          <>
            <h3 className="text-lg font-semibold text-gray-900">How the {itemNoun} add up</h3>
            <p className="text-sm text-gray-600">
              The 15 biggest {itemNoun}, with the rest grouped together. Band width is the number of studies.
            </p>
          </>
        )}
      </div>
      <div className="w-full overflow-x-auto">
        <div style={{ minWidth: 720, height }}>
          <ResponsiveContainer width="100%" height="100%">
            <Sankey
              data={data}
              nodePadding={18}
              nodeWidth={12}
              iterations={64}
              margin={{ top: 10, right: 230, bottom: 10, left: 10 }}
              node={<FlowNodeShape />}
              link={<FlowLinkShape />}
            >
              <Tooltip formatter={(value) => [`${value} studies`, '']} />
            </Sankey>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

interface SankeyNodeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: FlowNode & { depth?: number; value?: number };
}

function FlowNodeShape({ x = 0, y = 0, width = 0, height = 0, payload }: SankeyNodeProps) {
  if (!payload) return null;
  return (
    <g>
      <rect x={x} y={y} width={width} height={Math.max(height, 1)} fill={payload.color} rx={2} />
      <text
        x={x + width + 6}
        y={y + height / 2}
        fontSize={12}
        fill="#1F2A44"
        style={{ paintOrder: 'stroke', stroke: '#fff', strokeWidth: 3 }}
      >
        {labelLines(`${payload.name} (${payload.value})`, FLOW_LABEL_CHARS).map((line, index, lines) => (
          <tspan key={index} x={x + width + 6} dy={index === 0 ? `${0.35 - (lines.length - 1) * 0.6}em` : '1.2em'}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

interface SankeyLinkProps {
  sourceX?: number;
  targetX?: number;
  sourceY?: number;
  targetY?: number;
  sourceControlX?: number;
  targetControlX?: number;
  linkWidth?: number;
  payload?: { source?: FlowNode; target?: FlowNode };
}

function FlowLinkShape({
  sourceX = 0,
  targetX = 0,
  sourceY = 0,
  targetY = 0,
  sourceControlX = 0,
  targetControlX = 0,
  linkWidth = 0,
  payload,
}: SankeyLinkProps) {
  const color = payload?.source?.color === '#14213D' ? '#A39E95' : payload?.source?.color || '#A39E95';
  return (
    <path
      d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
      fill="none"
      stroke={color}
      strokeOpacity={0.35}
      strokeWidth={Math.max(linkWidth, 1)}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Tidied radial network                                               */
/* ------------------------------------------------------------------ */

function TidyNetwork({
  items,
  centerLabel,
  itemNoun,
  linkFor,
}: {
  items: ConnectionItem[];
  centerLabel: string;
  itemNoun: string;
  linkFor?: (item: ConnectionItem) => string | undefined;
}) {
  const presentCategories = CATEGORY_ORDER.filter((category) => items.some((item) => item.category === category));
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(presentCategories.length > 1 ? ['Unknown'] : []));
  const [topN, setTopN] = useState(15);

  const visible = items.filter((item) => !item.category || !hidden.has(item.category));
  const maxTop = Math.min(40, visible.length);
  const limit = Math.min(topN, maxTop);
  const shown = visible.slice(0, limit).sort((a, b) => {
    const order = CATEGORY_ORDER.indexOf(a.category || '') - CATEGORY_ORDER.indexOf(b.category || '');
    return order || b.count - a.count;
  });
  const rest = visible.slice(limit);
  const restCount = rest.reduce((sum, item) => sum + item.count, 0);

  type Node = { item?: ConnectionItem; label: string; count: number; color: string };
  const nodes: Node[] = shown.map((item) => ({
    item,
    label: displayName(item.name),
    count: item.count,
    color: item.category ? getCategoryColor(item.category) : DEFAULT_COLOR,
  }));
  if (rest.length > 0) {
    nodes.push({ label: `${rest.length} other ${itemNoun}`, count: restCount, color: '#D2CDC3' });
  }

  const width = 1200;
  const height = 720;
  const cx = width / 2;
  const cy = height / 2;
  const rx = 250;
  const ry = 250;
  const maxCount = Math.max(1, ...nodes.map((node) => node.count));

  const toggle = (category: string) => {
    setHidden((previous) => {
      const next = new Set(previous);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">Network of the top {itemNoun}</h3>
        <p className="text-sm text-gray-600">
          Node size and line width show the number of studies. Smaller {itemNoun} are grouped into one gray node.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          Show top
          <input
            type="range"
            min={Math.min(5, maxTop)}
            max={maxTop}
            value={limit}
            onChange={(e) => setTopN(Number(e.target.value))}
            className="w-36"
            aria-label={`Number of ${itemNoun} to show`}
          />
          <span className="font-semibold w-6">{limit}</span>
        </label>
        {presentCategories.map((category) => (
          <label key={category} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-300">
            <input type="checkbox" checked={!hidden.has(category)} onChange={() => toggle(category)} />
            <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: getCategoryColor(category) }} />
            {formatCategoryDisplayName(category)}
          </label>
        ))}
      </div>
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[720px] h-auto" role="img" aria-label={`Network of ${displayName(centerLabel)} and its top ${itemNoun}`}>
          {nodes.map((node, index) => {
            const angle = -Math.PI / 2 + (2 * Math.PI * index) / nodes.length;
            const x = cx + rx * Math.cos(angle);
            const y = cy + ry * Math.sin(angle);
            return (
              <line
                key={`edge-${node.label}`}
                x1={cx}
                y1={cy}
                x2={x}
                y2={y}
                stroke={node.color}
                strokeOpacity={0.55}
                strokeWidth={1 + Math.sqrt(node.count / maxCount) * 12}
                strokeDasharray={node.item ? undefined : '6 6'}
              />
            );
          })}
          {nodes.map((node, index) => {
            const angle = -Math.PI / 2 + (2 * Math.PI * index) / nodes.length;
            const cos = Math.cos(angle);
            const x = cx + rx * cos;
            const y = cy + ry * Math.sin(angle);
            const r = 6 + Math.sqrt(node.count / maxCount) * 20;
            const anchor = cos > 0.2 ? 'start' : cos < -0.2 ? 'end' : 'middle';
            const labelX = anchor === 'start' ? x + r + 6 : anchor === 'end' ? x - r - 6 : x;
            const labelY = anchor === 'middle' ? (Math.sin(angle) < 0 ? y - r - 8 : y + r + 16) : y + 4;
            const href = node.item ? linkFor?.(node.item) : undefined;
            const lines = wrapLines(`${node.label} (${node.count})`, 28);
            const lineHeight = 16;
            const firstY = anchor === 'middle'
              ? (Math.sin(angle) < 0 ? labelY - (lines.length - 1) * lineHeight : labelY)
              : labelY - ((lines.length - 1) * lineHeight) / 2;
            const content = (
              <g>
                <title>{`${node.label}: ${node.count} studies`}</title>
                <circle cx={x} cy={y} r={r} fill={node.color} stroke="#fff" strokeWidth={2} />
                <text x={labelX} y={firstY} textAnchor={anchor} fontSize={14} fill="#1F2A44" style={{ paintOrder: 'stroke', stroke: '#fff', strokeWidth: 4 }}>
                  {lines.map((line, lineIndex) => (
                    <tspan key={lineIndex} x={labelX} dy={lineIndex === 0 ? 0 : lineHeight}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
            return href ? (
              <a key={`node-${node.label}`} href={href} className="cursor-pointer hover:opacity-80">
                {content}
              </a>
            ) : (
              <g key={`node-${node.label}`}>{content}</g>
            );
          })}
          <circle cx={cx} cy={cy} r={18} fill="#14213D" />
          <text
            x={cx}
            y={cy + 38}
            textAnchor="middle"
            fontSize={15}
            fontWeight={700}
            fill="#14213D"
            style={{ paintOrder: 'stroke', stroke: '#fff', strokeWidth: 5 }}
          >
            {displayName(centerLabel)}
          </text>
        </svg>
      </div>
    </div>
  );
}

