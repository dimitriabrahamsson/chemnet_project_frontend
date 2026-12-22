import React from 'react';
import { Network } from 'lucide-react';
import { CATEGORY_COLORS, formatCategoryDisplayName } from '@/constants/categories';

interface ConnectionsDetailsProps {
  connections: Record<string, unknown>;
  title?: string;
}

const CONNECTION_DISPLAY_NAMES: Record<string, string> = {
  Inchikey: 'InChIKey',
  'Affiliation(s)': 'Affiliations',
  'Funding Sources': 'Funding sources',
  Affiliations: 'Affiliations',
  Countries: 'Countries',
  Researchers: 'Researchers',
  Universities: 'Universities',
  Chemicals: 'Chemicals',
  Companies: 'Companies',
  Collaborators: 'Collaborators',
};

const CATEGORY_PATTERN = /^(.*?)\s*\[(Government|University|Foundation|Company|Industry Nonprofit|Unknown)\]\s*(.*)$/;
const COUNT_PATTERN = /^(.*?)\s*\((\d+)\)$/;

interface ParsedEntry {
  name: string;
  category?: string;
  count?: string;
}

/** Split "Name [Category] (3)" into its parts; any part may be missing. */
export function parseEntry(text: string): ParsedEntry {
  let rest = text.trim();
  let count: string | undefined;
  const countMatch = rest.match(COUNT_PATTERN);
  if (countMatch) {
    rest = countMatch[1];
    count = countMatch[2];
  }
  const categoryMatch = rest.match(CATEGORY_PATTERN);
  if (categoryMatch) {
    const trailing = categoryMatch[3].trim();
    return { name: `${categoryMatch[1]}${trailing ? ` ${trailing}` : ''}`.trim(), category: categoryMatch[2], count };
  }
  return { name: rest, count };
}

/** A researcher's affiliations arrive as one "; "-separated string; list each once. */
export function splitAffiliations(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(/\s*;\s*/)
    .map((part) => part.trim())
    .filter((part) => {
      const key = part.toLowerCase().replace(/[\s,.]+/g, ' ').trim();
      if (!part || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** Funder or affiliation type, shown as a small chip with the type's colour. */
function CategoryChip({ category }: { category: string }) {
  const color = CATEGORY_COLORS[category] || CATEGORY_COLORS.Unknown;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-paper px-2 py-0.5 text-xs font-medium text-ink-soft whitespace-nowrap">
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} aria-hidden="true" />
      {formatCategoryDisplayName(category)}
    </span>
  );
}

function EntryRow({ text }: { text: string }) {
  const { name, category, count } = parseEntry(text);
  return (
    <li className="flex items-baseline justify-between gap-4 py-1.5 border-b border-rule/60 last:border-b-0">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ink">
        <span>{name}</span>
        {category && <CategoryChip category={category} />}
      </span>
      {count !== undefined && (
        <span className="font-mono text-sm tabular-nums text-ink-soft" title={`${count} ${count === '1' ? 'study' : 'studies'}`}>
          {count}
        </span>
      )}
    </li>
  );
}

const ConnectionsDetails: React.FC<ConnectionsDetailsProps> = ({ connections, title = "Connections" }) => {
  if (!connections || Object.keys(connections).length === 0) {
    return null;
  }

  const renderConnectionValue = (key: string, value: unknown) => {
    if (key === 'Affiliation(s)' && typeof value === 'string') {
      return splitAffiliations(value).map((affiliation, index) => (
        <li key={index} className="py-2 border-b border-rule/60 last:border-b-0 text-ink leading-relaxed">
          {affiliation}
        </li>
      ));
    }

    if (typeof value === 'string') {
      return <EntryRow text={value} />;
    }

    if (Array.isArray(value)) {
      return value.map((item, index) => (
        typeof item === 'string'
          ? <EntryRow key={index} text={item} />
          : <li key={index} className="py-1.5 text-ink">{JSON.stringify(item)}</li>
      ));
    }

    if (typeof value === 'object' && value !== null) {
      return <li className="py-1.5 text-ink">{JSON.stringify(value)}</li>;
    }

    return <li className="py-1.5 text-ink">{String(value)}</li>;
  };

  const hasCounts = (items: unknown) =>
    Array.isArray(items) && items.some((item) => typeof item === 'string' && COUNT_PATTERN.test(item));

  return (
    <div className="mt-6 bg-paper-dark border border-rule text-ink rounded-lg p-6">
      <div className="flex items-center gap-2 mb-4">
        <Network size={24} className="text-accent" />
        <h3 className="text-xl font-semibold">{title}</h3>
      </div>

      <div className="space-y-4">
        {Object.entries(connections).map(([key, items]) => (
          <details
            key={key}
            className="bg-white border border-rule rounded-md px-4 py-2"
          >
            <summary className="cursor-pointer font-semibold text-ink select-none">
              {CONNECTION_DISPLAY_NAMES[key] ?? key}
              {Array.isArray(items) && (
                <span className="ml-2 font-mono text-sm font-normal text-ink-soft">{items.length}</span>
              )}
            </summary>

            {hasCounts(items) && (
              <div className="flex justify-end mt-2 text-xs uppercase tracking-wide text-ink-soft">Studies</div>
            )}
            <ul className="mt-1 mb-1">
              {renderConnectionValue(key, items)}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
};

export default ConnectionsDetails;
