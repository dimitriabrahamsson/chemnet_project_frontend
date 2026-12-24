import type { ExploreResponse, ExploreView } from '@/services/api';
import { INDUSTRY_GROUPS } from '@/constants/industryGroups';
import type { ConnectionItem } from '@/utils/parseConnections';
import { linkForConnection } from '@/utils/searchLinks';

/** Plural noun for what a view lists. */
export const VIEW_NOUNS: Record<ExploreView, string> = {
  chemicals: 'chemicals',
  funders: 'funders',
  institutions: 'institutions',
  researchers: 'researchers',
  coauthors: 'co-authors',
  countries: 'countries',
};

/** Where clicking an item of a view leads. */
export function linkForView(view: ExploreView): ((item: ConnectionItem) => string | undefined) | undefined {
  switch (view) {
    case 'chemicals':
      return linkForConnection('Chemicals');
    case 'funders':
      return linkForConnection('Funding Sources');
    case 'institutions':
      return linkForConnection('Universities');
    case 'researchers':
    case 'coauthors':
      return linkForConnection('Researchers');
    default:
      return undefined;
  }
}

/**
 * One line above the charts: how many studies the filters keep, and how
 * many of them have an industry tie, as a thin split bar.
 */
export default function ExploreSummary({ data, isLoading }: { data: ExploreResponse | null; isLoading: boolean }) {
  if (!data) {
    return isLoading ? <p className="text-sm text-gray-600">Loading…</p> : null;
  }
  if (!data.success) {
    return <p className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">{data.message || 'Nothing found for these filters.'}</p>;
  }
  const studies = data.studies ?? 0;
  const ties = data.ties;
  const tied = ties ? ties.both + ties.funded + ties.authored : 0;
  const filtered = data.all_studies !== undefined && data.all_studies !== studies;

  return (
    <div className={`space-y-2 transition-opacity ${isLoading ? 'opacity-50' : ''}`} aria-busy={isLoading}>
      <p className="text-sm text-gray-700">
        <span className="font-mono font-semibold text-ink">{studies.toLocaleString()}</span>{' '}
        {studies === 1 ? 'study' : 'studies'}
        {filtered && <> of {data.all_studies!.toLocaleString()} match the filters</>}
        {ties && studies > 0 && (
          <>
            {' · '}
            <span className="font-mono font-semibold text-[#C8553D]">{tied.toLocaleString()}</span> with an industry funder or an industry-affiliated author ({Math.round((tied / studies) * 100)}%)
          </>
        )}
      </p>
      {ties && studies > 0 && (
        <div className="flex h-2 w-full max-w-xl overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
          {INDUSTRY_GROUPS.map((group) =>
            ties[group.key] > 0 ? (
              <span key={group.key} style={{ width: `${(ties[group.key] / studies) * 100}%`, background: group.color }} title={`${group.label}: ${ties[group.key]}`} />
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
