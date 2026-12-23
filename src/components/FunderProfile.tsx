import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import type { FunderProfile as FunderProfileData, FunderProfileSource } from '@/services/api';

// Funders in these categories get a track-record section. Without a profile
// they show a "not yet reviewed" note instead of nothing, so readers can tell
// "no record found" apart from "not checked yet".
export const TRACK_RECORD_CATEGORIES = ['company', 'industry nonprofit'];

export const hasTrackRecordSection = (category?: string | null) =>
  !!category && TRACK_RECORD_CATEGORIES.includes(category.trim().toLowerCase());

const formatReviewDate = (isoDate: string) => {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
};

function SourceList({ sources }: { sources: FunderProfileSource[] }) {
  return (
    <ul className="mt-1 flex flex-col gap-0.5">
      {sources.map((source) => (
        <li key={source.url}>
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-start gap-1.5 text-sm text-accent underline underline-offset-2 decoration-accent/40 hover:decoration-accent"
          >
            {source.label}
            <ExternalLink size={12} className="mt-1 shrink-0" aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function TrackRecordNotReviewed({ funder }: { funder: string }) {
  return (
    <section className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
      <h2 className="font-display text-xl font-bold text-gray-900">Track record</h2>
      <p className="mt-2 text-gray-700">
        The documented record of {funder} has not been reviewed yet. Full profiles cover the largest industry
        funders first, and short descriptions cover those that appear in two or more studies, following our{' '}
        <Link href="/editorial-policy" className="text-accent underline underline-offset-2">editorial policy</Link>.
      </p>
    </section>
  );
}

function ReviewNote({ profile }: { profile: FunderProfileData }) {
  return profile.review === 'description' ? (
    <p className="mt-5 text-xs text-gray-600">
      Description added {formatReviewDate(profile.last_reviewed)}. A full review of the track record has not been
      done yet.{' '}
      <Link href="/editorial-policy" className="underline underline-offset-2">Editorial policy and corrections</Link>
    </p>
  ) : (
    <p className="mt-5 text-xs text-gray-600">
      Last reviewed {formatReviewDate(profile.last_reviewed)}. Every entry cites a court record, agency finding,
      internal documents or peer-reviewed research.{' '}
      <Link href="/editorial-policy" className="underline underline-offset-2">Editorial policy and corrections</Link>
    </p>
  );
}

/**
 * A funder's profile. ``part`` splits it for the funder page, which opens
 * with the short "About" summary, then the charts, then the track record:
 * "summary" is the About card, "record" the dated entries (nothing for
 * description-only profiles), "all" both in one card.
 */
export default function FunderProfile({
  profile,
  compact = false,
  part = 'all',
}: {
  profile: FunderProfileData;
  compact?: boolean;
  part?: 'all' | 'summary' | 'record';
}) {
  const descriptionOnly = profile.review === 'description';
  const showSummary = part !== 'record';
  const showRecord = part !== 'summary' && !descriptionOnly;
  if (!showSummary && !showRecord) return null;
  const headingId = part === 'record' ? 'track-record-heading' : 'funder-about-heading';
  const heading = part === 'summary' || descriptionOnly
    ? `About ${profile.funder}`
    : part === 'record' ? 'Track record' : `Track record: ${profile.funder}`;
  // The review note sits with the record, or with the summary when there is no record.
  const showNote = part !== 'summary' || descriptionOnly;
  return (
    <section
      aria-labelledby={headingId}
      className={compact ? 'space-y-3' : 'bg-white border border-gray-200 rounded-lg p-6 mb-6'}
    >
      <h2
        id={headingId}
        className={compact ? 'text-base font-semibold text-gray-900' : 'font-display text-xl font-bold text-gray-900'}
      >
        {heading}
      </h2>
      {showSummary && (
        <div>
          <p className={`mt-2 text-gray-700 leading-relaxed ${compact ? 'text-sm' : ''}`}>{profile.summary}</p>
          {profile.summary_sources && profile.summary_sources.length > 0 && (
            <SourceList sources={profile.summary_sources} />
          )}
        </div>
      )}

      {showRecord && (profile.record.length === 0 ? (
        <p className={`mt-4 text-gray-700 ${compact ? 'text-sm' : ''}`}>
          No dated entries: nothing found in court records, agency findings, internal documents or peer-reviewed
          research that meets our evidence standard.
        </p>
      ) : (
        <ol className={`${compact ? 'mt-3 space-y-3' : 'mt-5 space-y-4'} border-l-2 border-gray-200`}>
          {profile.record.map((entry, index) => (
            <li key={`${entry.period}-${index}`} className="relative pl-5">
              <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
              <p className="font-mono text-sm font-semibold text-gray-900">{entry.period}</p>
              <p className={`mt-1 text-gray-800 leading-relaxed ${compact ? 'text-sm' : ''}`}>{entry.what}</p>
              <p className={`mt-1 text-gray-700 leading-relaxed ${compact ? 'text-sm' : ''}`}>
                <span className="font-semibold text-gray-900">Outcome: </span>
                {entry.outcome}
              </p>
              <SourceList sources={entry.sources} />
            </li>
          ))}
        </ol>
      ))}

      {showNote && <ReviewNote profile={profile} />}
    </section>
  );
}
