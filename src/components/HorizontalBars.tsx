'use client';

import { ChevronRight } from 'lucide-react';

export interface HorizontalBarRow {
  key: string;
  label: string;
  value: number;
  color: string;
  selected?: boolean;
}

interface HorizontalBarsProps {
  rows: HorizontalBarRow[];
  /** What the percentages are out of. */
  total: number;
  /** Words after the percentage, e.g. "of funded studies". */
  shareLabel: string;
  onSelect?: (key: string) => void;
  /** Screen-reader text for what choosing a row does. */
  actionLabel?: string;
}

/**
 * A ranked bar list: full label on the left (wrapping, never cut), a bar
 * scaled to the largest row, then the count and share. Each row is a button.
 */
export default function HorizontalBars({ rows, total, shareLabel, onSelect, actionLabel }: HorizontalBarsProps) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ol className="space-y-1">
      {rows.map((row) => {
        const width = (row.value / max) * 100;
        const share = total > 0 ? (row.value / total) * 100 : 0;
        return (
          <li key={row.key}>
            <button
              type="button"
              onClick={() => onSelect?.(row.key)}
              aria-pressed={row.selected || undefined}
              className={`group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 rounded-md px-2 py-2 text-left sm:grid-cols-[minmax(160px,260px)_minmax(0,1fr)_9.5rem] ${
                row.selected ? 'bg-gray-100' : 'hover:bg-gray-50'
              }`}
            >
              <span className="text-[15px] font-medium leading-snug text-ink">
                {row.label}
                {actionLabel ? <span className="sr-only">: {actionLabel}</span> : null}
              </span>
              <span className="col-span-2 row-start-2 block h-5 sm:col-span-1 sm:row-start-auto" aria-hidden="true">
                <span
                  className="block h-full rounded-[3px] transition-[width] duration-300"
                  style={{ width: `${Math.max(width, 0.6)}%`, backgroundColor: row.color }}
                />
              </span>
              <span className="col-start-2 row-start-1 flex items-baseline justify-end gap-2 whitespace-nowrap sm:col-start-auto sm:row-start-auto">
                <span className="font-mono text-sm font-semibold text-ink">{row.value.toLocaleString()}</span>
                <span className="font-mono text-xs text-gray-600" title={`${share.toFixed(1)}% ${shareLabel}`}>
                  {share < 0.1 && share > 0 ? '<0.1' : share.toFixed(1)}%
                </span>
                <ChevronRight size={16} className="self-center text-gray-400 group-hover:text-ink" aria-hidden="true" />
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
