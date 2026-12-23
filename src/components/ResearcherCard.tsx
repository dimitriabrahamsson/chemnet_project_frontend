import { ResearcherMatch } from '@/services/api';

function years(match: ResearcherMatch) {
  const { FirstYear: first, LastYear: last } = match;
  if (!first && !last) return '';
  if (!first || !last || first === last) return String(first || last);
  return `${first}–${last}`;
}

function studies(count?: number) {
  if (count === undefined) return '';
  return `${count} ${count === 1 ? 'study' : 'studies'}`;
}

/** ORCID's own green iD mark, as their brand guidelines ask for next to an iD. */
function OrcidMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 256 256" aria-hidden="true" className="shrink-0">
      <circle cx="128" cy="128" r="128" fill="#A6CE39" />
      <path fill="#fff" d="M86.3 186.2H70.9V79.1h15.4v107.1zM108.9 79.1h41.6c39.6 0 57 28.3 57 53.6 0 27.5-21.5 53.6-56.8 53.6h-41.8V79.1zm15.4 93.3h24.5c34.9 0 42.9-26.5 42.9-39.7 0-21.5-13.7-39.7-43.7-39.7h-23.7v79.4zM88.7 56.8c0 5.5-4.5 10.1-10.1 10.1s-10.1-4.6-10.1-10.1c0-5.6 4.5-10.1 10.1-10.1s10.1 4.6 10.1 10.1z" />
    </svg>
  );
}

export function OrcidLink({ orcid }: { orcid: string }) {
  return (
    <a
      href={`https://orcid.org/${orcid}`}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-blue-700 underline-offset-2 hover:underline"
    >
      <OrcidMark />
      <span className="font-mono">{orcid}</span>
    </a>
  );
}

/** Who this researcher is: name, ORCID iD, studies and years, affiliations. */
export default function ResearcherSummary({ match, compact = false }: { match: ResearcherMatch; compact?: boolean }) {
  const facts = [studies(match.StudyCount), years(match)].filter(Boolean).join(' · ');
  const otherSpellings = (match.Names || []).filter((name) => name !== match.Researcher);
  const others = match.OtherAffiliations || [];
  const moreCount = (match.OtherAffiliationCount || 0) - others.length;

  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-medium text-gray-900">{match.Researcher}</span>
        {facts && <span className="text-sm text-gray-500 font-mono">{facts}</span>}
      </div>
      {match.ORCID && <OrcidLink orcid={match.ORCID} />}
      {match.Affiliation ? (
        <div className="text-sm text-gray-700">{match.Affiliation}</div>
      ) : match.SharedAffiliation ? (
        <div className="text-sm text-gray-600">
          <span className="italic">Own affiliation not given.</span>{' '}
          <span className="text-gray-500">
            Their papers list one address block for all authors: {match.SharedAffiliation}
          </span>
        </div>
      ) : (
        <div className="text-sm italic text-gray-500">No affiliation listed in the papers</div>
      )}
      {!compact && others.length > 0 && (
        <div className="text-sm text-gray-500">
          <span className="text-gray-600">Also:</span>{' '}
          {others.join('; ')}
          {moreCount > 0 && ` and ${moreCount} more`}
        </div>
      )}
      {!compact && otherSpellings.length > 0 && (
        <div className="text-xs text-gray-500">Also published as {otherSpellings.join('; ')}</div>
      )}
    </div>
  );
}
