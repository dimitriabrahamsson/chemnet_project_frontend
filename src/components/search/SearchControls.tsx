'use client';

import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronDown, Factory } from 'lucide-react';
import type { ExploreView, IndustryFilter } from '@/services/api';
import { ALL_CHEMICALS, BROAD_CHEMICAL_GROUPS, CHEMICAL_CLASS_GROUPS } from '@/constants/chemicalGroups';
import { CATEGORY_DISPLAY_NAMES } from '@/constants/categories';

export interface ViewOption {
  key: ExploreView;
  label: string;
  icon: LucideIcon;
}

/** "Show from its studies": what the chart lists for the searched name. */
export function ViewSwitch({ options, value, onChange }: { options: ViewOption[]; value: ExploreView; onChange: (view: ExploreView) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="text-sm font-medium text-gray-700">Show from its studies</span>
      <div role="radiogroup" aria-label="Show from its studies" className="inline-flex flex-wrap rounded-xl border border-gray-300 bg-white p-1">
        {options.map(({ key, label, icon: Icon }) => {
          const selected = key === value;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(key)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                selected ? 'bg-ink text-white' : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const INDUSTRY_OPTIONS: Array<{ key: IndustryFilter; label: string }> = [
  { key: 'all', label: 'All studies' },
  { key: 'highlight', label: 'Highlight industry ties' },
  { key: 'only', label: 'Only studies with industry ties' },
];

export const FUNDER_TYPE_OPTIONS = ['Government', 'University', 'Foundation', 'Company', 'Industry Nonprofit'];

interface FilterChipsProps {
  industry: IndustryFilter;
  onIndustryChange: (value: IndustryFilter) => void;
  /** Years the searched name's studies cover. */
  yearRange?: [number, number] | null;
  yearFrom?: number;
  yearTo?: number;
  onYearsChange: (from?: number, to?: number) => void;
  /** Shown when the view lists chemicals. */
  chemicalGroup?: string;
  onChemicalGroupChange?: (value: string) => void;
  /** Shown on the universities search. */
  funderType?: string;
  onFunderTypeChange?: (value: string) => void;
  children?: React.ReactNode;
}

/** Narrow the searched name's studies. Every change applies at once. */
export function FilterChips({
  industry,
  onIndustryChange,
  yearRange,
  yearFrom,
  yearTo,
  onYearsChange,
  chemicalGroup,
  onChemicalGroupChange,
  funderType,
  onFunderTypeChange,
  children,
}: FilterChipsProps) {
  const industryLabel = industry === 'all' ? 'Industry ties' : industry === 'highlight' ? 'Industry ties: highlighted' : 'Industry ties: only';
  const yearsActive = yearFrom !== undefined || yearTo !== undefined;
  const lowYear = yearRange?.[0];
  const highYear = yearRange?.[1];
  const yearLabel = yearsActive ? `Years ${yearFrom ?? lowYear ?? ''}–${yearTo ?? highYear ?? ''}` : 'Years: all';
  const years = lowYear && highYear ? Array.from({ length: highYear - lowYear + 1 }, (_, index) => lowYear + index) : [];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-medium text-gray-700">Filters</span>

      <Chip label={industryLabel} active={industry !== 'all'} icon={Factory}>
        {(close) => (
          <div className="w-72 p-1" role="radiogroup" aria-label="Industry ties">
            {INDUSTRY_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                role="radio"
                aria-checked={industry === option.key}
                onClick={() => {
                  onIndustryChange(option.key);
                  close();
                }}
                className={`block w-full rounded-md px-3 py-2 text-left text-sm ${industry === option.key ? 'bg-accent/10 font-semibold text-ink' : 'text-gray-700 hover:bg-gray-100'}`}
              >
                {option.label}
              </button>
            ))}
            <p className="px-3 pb-1 pt-2 text-xs text-gray-600">
              A tie is an industry funder or an author with an industry affiliation, as published.
            </p>
          </div>
        )}
      </Chip>

      <Chip label={yearLabel} active={yearsActive}>
        {(close) => (
          <div className="w-64 p-3">
            {years.length === 0 ? (
              <p className="text-sm text-gray-600">Search first to see the years covered.</p>
            ) : (
              <div className="flex items-end gap-2">
                <YearSelect label="From" value={yearFrom ?? lowYear!} years={years} onChange={(value) => onYearsChange(value === lowYear ? undefined : value, yearTo !== undefined && yearTo < value ? undefined : yearTo)} />
                <YearSelect label="To" value={yearTo ?? highYear!} years={years} onChange={(value) => onYearsChange(yearFrom !== undefined && yearFrom > value ? undefined : yearFrom, value === highYear ? undefined : value)} />
              </div>
            )}
            {yearsActive && (
              <button
                type="button"
                onClick={() => {
                  onYearsChange(undefined, undefined);
                  close();
                }}
                className="mt-3 text-sm font-medium text-accent hover:underline"
              >
                All years
              </button>
            )}
          </div>
        )}
      </Chip>

      {chemicalGroup !== undefined && onChemicalGroupChange && (
        <Chip label={chemicalGroup === ALL_CHEMICALS ? 'Chemical group: all' : chemicalGroup} active={chemicalGroup !== ALL_CHEMICALS}>
          {(close) => (
            <div className="max-h-80 w-72 overflow-y-auto p-1">
              <Option selected={chemicalGroup === ALL_CHEMICALS} onClick={() => { onChemicalGroupChange(ALL_CHEMICALS); close(); }}>All chemicals</Option>
              <GroupHeading>Broad type</GroupHeading>
              {BROAD_CHEMICAL_GROUPS.map((option) => (
                <Option key={option} selected={chemicalGroup === option} onClick={() => { onChemicalGroupChange(option); close(); }}>{option}</Option>
              ))}
              <GroupHeading>Chemical class</GroupHeading>
              {CHEMICAL_CLASS_GROUPS.map((option) => (
                <Option key={option} selected={chemicalGroup === option} onClick={() => { onChemicalGroupChange(option); close(); }}>{option}</Option>
              ))}
            </div>
          )}
        </Chip>
      )}

      {funderType !== undefined && onFunderTypeChange && (
        <Chip label={funderType === 'all' ? 'Funder type: all' : `Funded by: ${CATEGORY_DISPLAY_NAMES[funderType] || funderType}`} active={funderType !== 'all'}>
          {(close) => (
            <div className="w-64 p-1">
              <Option selected={funderType === 'all'} onClick={() => { onFunderTypeChange('all'); close(); }}>All funder types</Option>
              {FUNDER_TYPE_OPTIONS.map((option) => (
                <Option key={option} selected={funderType === option} onClick={() => { onFunderTypeChange(option); close(); }}>
                  {CATEGORY_DISPLAY_NAMES[option] || option}
                </Option>
              ))}
            </div>
          )}
        </Chip>
      )}

      {children}
    </div>
  );
}

function Chip({ label, active, icon: Icon, children }: { label: string; active: boolean; icon?: LucideIcon; children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
          active ? 'border-accent bg-accent/10 text-ink' : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
        }`}
      >
        {Icon && <Icon size={15} aria-hidden="true" className={active ? 'text-[#C8553D]' : 'text-gray-500'} />}
        {label}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 rounded-xl border border-gray-200 bg-white shadow-xl">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function Option({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`block w-full rounded-md px-3 py-1.5 text-left text-sm ${selected ? 'bg-accent/10 font-semibold text-ink' : 'text-gray-700 hover:bg-gray-100'}`}
    >
      {children}
    </button>
  );
}

function GroupHeading({ children }: { children: React.ReactNode }) {
  return <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{children}</p>;
}

function YearSelect({ label, value, years, onChange }: { label: string; value: number; years: number[]; onChange: (value: number) => void }) {
  return (
    <label className="flex-1 text-xs font-medium text-gray-600">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-ink"
      >
        {years.map((year) => (
          <option key={year} value={year}>{year}</option>
        ))}
      </select>
    </label>
  );
}
