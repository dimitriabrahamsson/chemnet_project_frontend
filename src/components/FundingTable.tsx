'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, ExternalLink, Maximize2, Minimize2, RotateCw, Search, X } from 'lucide-react';
import FunderProfile from '@/components/FunderProfile';
import { fundingApi, CompanyDetailsResponse, FunderFamily, FunderFamilyMember } from '../services/api';
import { formatCategoryDisplayName, getCategoryColor, getCategoryTextColor } from '@/constants/categories';
import { debugError } from '@/utils/logger';

/*
 * The periodic table of funders.
 *
 * Each column is a family of similar funders (oil and gas companies,
 * environment agencies, ...), ranked top to bottom by studies funded, laid out
 * in the shape of the periodic table: tall columns 1, 2 and 13-18, short
 * columns 3-12, and two long series rows underneath. A family's colour comes
 * from its funder type; its shade tells it apart from the type's other families.
 */

const TYPE_ORDER = ['Government', 'Company', 'Industry Nonprofit', 'Foundation', 'University'];

/** Rows (1-7) that a group's tiles occupy, as in the periodic table. */
const groupRows = (group: number): number[] => {
  if (group === 1 || group === 18) return [1, 2, 3, 4, 5, 6, 7];
  if (group === 2 || group >= 13) return [2, 3, 4, 5, 6, 7];
  return [4, 5, 6, 7];
};

const hexToRgb = (hex: string) => {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
};

const mix = (hex: string, target: string, amount: number) => {
  const a = hexToRgb(hex);
  const b = hexToRgb(target);
  return `#${a.map((v, i) => Math.round(v * (1 - amount) + b[i] * amount).toString(16).padStart(2, '0')).join('')}`;
};

const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Shade i of n for a funder type: from darker to lighter than its colour. */
const familyShade = (type: string, index: number, count: number) => {
  const base = getCategoryColor(type);
  if (count <= 1) return base;
  const t = -0.35 + (index / (count - 1)) * 0.9;
  return t < 0 ? mix(base, '#0B1426', -t) : mix(base, '#FFFFFF', t);
};

/** Ink or white, whichever reads at 4.5:1 or better on the background. */
const textOn = (background: string) => (1.05 / (luminance(background) + 0.05) >= 4.5 ? '#FFFFFF' : '#14213D');

type ShadedFamily = FunderFamily & { color: string; text: string };

interface TileProps {
  member: FunderFamilyMember;
  family: ShadedFamily;
  onOpen: (member: FunderFamilyMember, family: ShadedFamily) => void;
  className?: string;
  style?: React.CSSProperties;
}

const Tile = ({ member, family, onOpen, className = '', style }: TileProps) => {
  const symbolSize = member.symbol.length <= 3 ? 'text-[30px]' : member.symbol.length === 4 ? 'text-[24px]' : 'text-[19px]';
  return (
    <button
      type="button"
      onClick={() => onOpen(member, family)}
      title={`${member.name}: ${member.studies.toLocaleString()} studies`}
      className={`flex flex-col gap-0.5 rounded text-left p-2 min-h-[150px] transition-shadow hover:shadow-lg hover:outline hover:outline-2 hover:outline-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${className}`}
      style={{ backgroundColor: family.color, color: family.text, ...style }}
    >
      <span className="flex justify-between w-full font-mono text-[11px] font-medium opacity-90">
        <span aria-label={`Rank ${member.rank}`}>{member.rank}</span>
        <span>{member.studies.toLocaleString()}</span>
      </span>
      <span className={`font-display font-bold leading-none ${symbolSize}`} aria-hidden="true">{member.symbol}</span>
      <span className="text-[10.5px] leading-tight [overflow-wrap:break-word] hyphens-auto">{member.name}</span>
    </button>
  );
};

const FamilyHeading = ({ family, onOpen, className = '', style }: { family: ShadedFamily; onOpen: (family: ShadedFamily) => void; className?: string; style?: React.CSSProperties }) => (
  <button
    type="button"
    onClick={() => onOpen(family)}
    className={`text-left text-[11px] font-semibold leading-tight text-ink border-b-[3px] pb-1 hover:underline ${className}`}
    style={{ borderColor: family.color, ...style }}
    title={`All ${family.funders.toLocaleString()} funders in ${family.name}`}
  >
    {family.slot === 'group' && <span className="font-mono text-gray-600 mr-1">{family.position}</span>}
    {family.name}
  </button>
);

const FundingTable: React.FC<{ className?: string }> = ({ className = '' }) => {
  const router = useRouter();
  const [families, setFamilies] = useState<FunderFamily[]>([]);
  const [totalFunders, setTotalFunders] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  // "Fit" shrinks the whole table to the screen width; "full" shows it at full
  // size and scrolls sideways. The choice is remembered on this device.
  const TABLE_WIDTH = 1840;
  const [view, setView] = useState<'fit' | 'full'>('fit');
  const [scale, setScale] = useState(1);
  const [tableHeight, setTableHeight] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem('funderTableView');
    if (saved === 'fit' || saved === 'full') setView(saved);
  }, []);

  const chooseView = (next: 'fit' | 'full') => {
    setView(next);
    window.localStorage.setItem('funderTableView', next);
  };

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const table = tableRef.current;
    if (!viewport || !table) return;
    const measure = () => {
      setScale(Math.min(1, viewport.clientWidth / TABLE_WIDTH));
      setTableHeight(table.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(table);
    return () => observer.disconnect();
  });

  const [selected, setSelected] = useState<{ member: FunderFamilyMember; family: ShadedFamily } | null>(null);
  const [details, setDetails] = useState<CompanyDetailsResponse | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [openFamily, setOpenFamily] = useState<ShadedFamily | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FunderFamilyMember[] | null>(null);

  const load = async () => {
    setLoading(true);
    const response = await fundingApi.getFunderFamilies();
    if (response.success && response.families) {
      setFamilies(response.families);
      setTotalFunders(response.total_funders ?? 0);
      setError(null);
    } else {
      setError(response.message || 'Could not load the funders. The server may be starting up; try again in a minute.');
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelected(null);
        setOpenFamily(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const shaded: ShadedFamily[] = useMemo(() => {
    const byType: Record<string, FunderFamily[]> = {};
    families.forEach((family) => {
      (byType[family.type] ||= []).push(family);
    });
    return families.map((family) => {
      const siblings = byType[family.type];
      const color = familyShade(family.type, siblings.indexOf(family), siblings.length);
      return { ...family, color, text: textOn(color) };
    });
  }, [families]);

  const groups = shaded.filter((family) => family.slot === 'group');
  const series = shaded.filter((family) => family.slot === 'series');

  const openMember = async (member: FunderFamilyMember, family: ShadedFamily) => {
    setOpenFamily(null);
    setSelected({ member, family });
    setDetails(null);
    setLoadingDetails(true);
    try {
      setDetails(await fundingApi.getCompanyDetails(member.name));
    } catch (err) {
      debugError('Error loading funder details:', err);
      setDetails({ success: false, error: 'Failed to load funder details' });
    } finally {
      setLoadingDetails(false);
    }
  };

  const openWholeFamily = async (family: ShadedFamily) => {
    setOpenFamily(family);
    setFamilyMembers(null);
    const response = await fundingApi.getFunderFamily(family.id);
    setFamilyMembers(response.success && response.family ? response.family.members : []);
  };

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (query.trim()) router.push(`/companies?q=${encodeURIComponent(query.trim())}`);
  };

  if (loading) {
    return (
      <div className={`flex justify-center items-center h-64 ${className}`} role="status" aria-label="Loading funders">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bg-white border border-rule rounded-lg p-6 flex flex-wrap items-center gap-4 ${className}`}>
        <AlertCircle className="text-industry" size={22} aria-hidden="true" />
        <p className="text-ink flex-1">{error}</p>
        <button type="button" onClick={load} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md bg-ink text-white font-semibold">
          <RotateCw size={16} aria-hidden="true" /> Try again
        </button>
      </div>
    );
  }

  const legendTypes = TYPE_ORDER.map((type) => ({
    type,
    shades: shaded.filter((family) => family.type === type),
  }));

  const legend = (
    <div className="flex flex-col gap-3">
      <p className="text-sm leading-relaxed text-gray-600 max-w-xl">
        Each column is a family of similar funders, ranked top to bottom by the number of studies they funded.
        Colours mark the funder type; shades tell its families apart. Click a tile for the funder, or a column
        heading for every funder in that family.
      </p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
        {legendTypes.map(({ type, shades }) => (
          <li key={type} className="flex items-center gap-2 text-sm text-ink">
            <span className="flex gap-0.5" aria-hidden="true">
              {shades.map((family) => (
                <span key={family.id} className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: family.color }} title={family.name}></span>
              ))}
            </span>
            {(type === 'Company' || type === 'Industry Nonprofit') && <span className="text-gray-600">Industry:</span>}
            {formatCategoryDisplayName(type)}
          </li>
        ))}
      </ul>
    </div>
  );

  const key = (
    <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs text-ink">
      <dt className="font-semibold">Top left</dt><dd>rank among all {totalFunders.toLocaleString()} funders (1 = most studies)</dd>
      <dt className="font-semibold">Top right</dt><dd>studies funded</dd>
      <dt className="font-semibold">Symbol</dt><dd>short name made for this table</dd>
      <dt className="font-semibold">Bottom</dt><dd>full name</dd>
    </dl>
  );

  return (
    <div className={className}>
      {/* Wide screens: the periodic table. */}
      <div className="hidden lg:flex flex-wrap items-center gap-3 mb-3">
        <div role="group" aria-label="Table size" className="inline-flex rounded-md border border-gray-300 bg-white p-0.5">
          {([
            ['fit', 'Fit to screen', Minimize2],
            ['full', 'Full size', Maximize2],
          ] as const).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => chooseView(value)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded text-sm font-medium ${
                view === value ? 'bg-ink text-white' : 'text-ink hover:bg-gray-100'
              }`}
            >
              <Icon size={15} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        {scale < 1 && (
          <span className="text-sm text-gray-600">
            {view === 'fit' ? 'Switch to full size for larger names.' : 'Scroll sideways to see all 18 columns.'}
          </span>
        )}
      </div>
      <div
        ref={viewportRef}
        className={`hidden lg:block pb-2 ${view === 'full' ? 'overflow-x-auto' : 'overflow-hidden'}`}
        style={view === 'fit' && scale < 1 && tableHeight ? { height: tableHeight * scale + 8 } : undefined}
        tabIndex={0}
        aria-label="Periodic table of funders"
      >
        <div
          ref={tableRef}
          style={
            view === 'fit' && scale < 1
              ? { width: TABLE_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }
              : { minWidth: TABLE_WIDTH }
          }
        >
          <div
            className="grid gap-1.5"
            style={{ gridTemplateColumns: 'repeat(18, minmax(96px, 1fr))', gridTemplateRows: 'auto repeat(7, 150px)' }}
          >
            <div className="flex gap-8 items-start pr-4" style={{ gridColumn: '3 / 13', gridRow: '1 / 4' }}>
              <div className="flex-1">{legend}</div>
              <div className="w-64 shrink-0 pt-1">{key}</div>
            </div>
            {groups.map((family) => {
              const rows = groupRows(family.position);
              return [
                <FamilyHeading
                  key={`${family.id}-heading`}
                  family={family}
                  onOpen={openWholeFamily}
                  className="self-end"
                  style={{ gridColumn: family.position, gridRow: rows[0] }}
                />,
                ...family.members.slice(0, rows.length).map((member, index) => (
                  <Tile
                    key={member.name}
                    member={member}
                    family={family}
                    onOpen={openMember}
                    style={{ gridColumn: family.position, gridRow: rows[index] + 1 }}
                  />
                )),
              ];
            })}
          </div>

          <div className="grid gap-1.5 mt-8" style={{ gridTemplateColumns: 'repeat(18, minmax(96px, 1fr))', gridAutoRows: '150px' }}>
            {series.map((family, row) => [
              <div
                key={`${family.id}-label`}
                className="flex flex-col justify-center items-end text-right pr-3 border-r-[3px]"
                style={{ gridColumn: '1 / 3', gridRow: row + 1, borderColor: family.color }}
              >
                <button type="button" onClick={() => openWholeFamily(family)} className="text-sm font-semibold text-ink leading-tight hover:underline">
                  {family.name}
                </button>
                <span className="text-xs text-gray-600 mt-1">
                  {family.funders.toLocaleString()} funders · {row === 0 ? 'lanthanide' : 'actinide'}-style row
                </span>
              </div>,
              ...family.members.slice(0, 14).map((member, index) => (
                <Tile
                  key={member.name}
                  member={member}
                  family={family}
                  onOpen={openMember}
                  style={{ gridColumn: index + 3, gridRow: row + 1 }}
                />
              )),
            ])}
          </div>
        </div>
      </div>

      {/* Phones and tablets: the same families, one after another. */}
      <div className="lg:hidden flex flex-col gap-6">
        {legend}
        {key}
        {[...groups, ...series].map((family) => (
          <section key={family.id} aria-label={family.name}>
            <FamilyHeading family={family} onOpen={openWholeFamily} className="w-full text-sm mb-2" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {family.members.map((member) => (
                <Tile key={member.name} member={member} family={family} onOpen={openMember} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Look up any funder. */}
      <form onSubmit={submitSearch} className="mt-10 max-w-2xl">
        <label htmlFor="funder-lookup" className="block font-display text-2xl font-bold text-ink mb-2">Look up any funder</label>
        <p className="text-sm text-gray-600 mb-3">
          The table shows the largest funders in each family. Search all {totalFunders.toLocaleString()} funders for their studies, network and profile.
        </p>
        <div className="flex gap-2">
          <div className="flex-1 flex items-center gap-2 bg-white border border-gray-300 rounded-md px-3 min-h-[48px]">
            <Search size={16} className="text-gray-600" aria-hidden="true" />
            <input
              id="funder-lookup"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. Shell, NIEHS, American Chemistry Council"
              className="flex-1 bg-transparent outline-none text-ink"
            />
          </div>
          <button type="submit" disabled={!query.trim()} className="min-h-[48px] px-5 rounded-md bg-ink text-white font-semibold disabled:opacity-50">
            Search
          </button>
        </div>
      </form>

      {/* Whole family */}
      {openFamily && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="family-title">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpenFamily(null)}></div>
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-start gap-4 p-5 border-b border-gray-200" style={{ borderTop: `6px solid ${openFamily.color}` }}>
              <div>
                <h2 id="family-title" className="font-display text-2xl font-bold text-ink">{openFamily.name}</h2>
                <p className="text-sm text-gray-600">
                  {formatCategoryDisplayName(openFamily.type)} · {openFamily.funders.toLocaleString()} funders
                </p>
              </div>
              <button type="button" onClick={() => setOpenFamily(null)} aria-label="Close" className="text-gray-500 hover:text-ink p-2">
                <X size={22} />
              </button>
            </div>
            <ol className="overflow-y-auto p-2">
              {familyMembers === null ? (
                <li className="p-4 text-gray-600">Loading…</li>
              ) : familyMembers.length === 0 ? (
                <li className="p-4 text-gray-600">No funders found.</li>
              ) : (
                familyMembers.map((member) => (
                  <li key={member.name}>
                    <button
                      type="button"
                      onClick={() => openMember(member, openFamily)}
                      className="w-full flex justify-between gap-4 text-left px-3 py-2 rounded hover:bg-gray-100 text-sm text-ink"
                    >
                      <span>{member.name}</span>
                      <span className="font-mono text-gray-600 whitespace-nowrap">{member.studies.toLocaleString()}</span>
                    </button>
                  </li>
                ))
              )}
            </ol>
          </div>
        </div>
      )}

      {/* One funder */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="funder-title">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelected(null)}></div>
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 max-h-[85vh] overflow-hidden flex flex-col">
            <div className="flex justify-between items-start gap-4 p-5 border-b border-gray-200" style={{ borderTop: `6px solid ${selected.family.color}` }}>
              <div>
                <h2 id="funder-title" className="font-display text-2xl font-bold text-ink leading-tight">{selected.member.name}</h2>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span
                    className="px-2 py-0.5 rounded-full text-xs font-semibold"
                    style={{ backgroundColor: getCategoryColor(selected.family.type), color: getCategoryTextColor(selected.family.type) }}
                  >
                    {formatCategoryDisplayName(selected.family.type)}
                  </span>
                  <span className="text-xs text-gray-600">{selected.family.name}</span>
                </div>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close" className="text-gray-500 hover:text-ink p-2">
                <X size={22} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <p className="text-sm text-ink">
                <span className="font-mono font-semibold">{selected.member.studies.toLocaleString()}</span> studies funded ·
                rank <span className="font-mono font-semibold">{selected.member.rank}</span> of {totalFunders.toLocaleString()}
              </p>

              <div>
                <h3 className="text-sm font-semibold text-ink mb-1">Chemicals it funds most</h3>
                {loadingDetails ? (
                  <p className="text-sm text-gray-600">Loading…</p>
                ) : details?.success && details.top_chemicals?.length ? (
                  <ul className="text-sm">
                    {details.top_chemicals.map(([name, count]) => (
                      <li key={name} className="flex justify-between py-1 border-b border-gray-100 last:border-0">
                        <span className="text-ink">{name}</span>
                        <span className="font-mono text-gray-600">{count}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-600">No chemical data available.</p>
                )}
              </div>

              {details?.success && details.profile && <FunderProfile profile={details.profile} compact />}

              {details?.success && details.description?.description && (
                <div className="text-sm">
                  <p className="text-gray-700 leading-relaxed">{details.description.description}</p>
                  {details.description.url && (
                    <a
                      href={details.description.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 mt-1 font-medium text-accent underline underline-offset-2"
                    >
                      Read more on Wikipedia <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              <a
                href={`/companies?q=${encodeURIComponent(selected.member.name)}`}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-ink text-white font-semibold"
              >
                See its studies and network
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FundingTable;
