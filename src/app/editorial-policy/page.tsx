import type { Metadata } from 'next';
import Link from 'next/link';
import Navigation from '@/components/Navigation';

export const metadata: Metadata = { title: 'Editorial policy' };

export default function EditorialPolicyPage() {
  return (
    <>
      <Navigation />
      <main className="max-w-3xl mx-auto px-4 py-10 text-gray-800 leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-gray-900">Editorial policy for funder profiles</h1>
        <p className="mt-4">
          Funder profiles report what the public record shows about a funder&apos;s actions affecting science,
          regulation, or what the public knew about health and environmental risks. They do not characterise motives.
        </p>

        <h2 className="font-display text-xl font-bold text-gray-900 mt-8">What counts as evidence</h2>
        <p className="mt-2">Every entry rests on at least one of these:</p>
        <ol className="mt-2 list-decimal pl-6 space-y-1">
          <li>A court judgment, jury verdict, consent decree or settlement agreement.</li>
          <li>
            A finding, order, penalty or consent agreement from a government agency, such as the US EPA, the US
            Department of Justice, the SEC or a state attorney general.
          </li>
          <li>
            The funder&apos;s own internal documents, as released in litigation or held in public archives such as the
            UCSF Industry Documents Library.
          </li>
          <li>Peer-reviewed research that analyses those documents or events.</li>
        </ol>
        <p className="mt-2">
          News reporting can add context but is never the only source for an entry. Material from advocacy groups is
          not used as a source.
        </p>

        <h2 className="font-display text-xl font-bold text-gray-900 mt-8">How entries are written</h2>
        <ul className="mt-2 list-disc pl-6 space-y-1">
          <li>
            Each entry states what was done, by whom and when, and what a court or agency concluded. Words such as
            &ldquo;lied&rdquo; are used only when quoting a court or agency, with attribution.
          </li>
          <li>A settlement is described as a settlement. If the funder did not admit wrongdoing, the entry says so.</li>
          <li>Allegations that were never decided are labelled as allegations. Pending lawsuits are left out until a court rules.</li>
          <li>Facts that cut the other way, such as an appeal won or a finding reversed, are included.</li>
          <li>
            Conduct by a predecessor or acquired company is named as such, for example &ldquo;Texaco, acquired by
            Chevron in 2001&rdquo;.
          </li>
        </ul>

        <h2 className="font-display text-xl font-bold text-gray-900 mt-8">Coverage and review</h2>
        <p className="mt-2">
          Profiles are written for companies and industry-funded nonprofits, starting with those that fund the most
          studies in the database. A funder without a profile is marked &ldquo;not yet reviewed&rdquo;, which is not
          the same as having no record. Funders that appear in two or more studies but have no full profile yet get a
          short description of who they are, cited to their own website or an official source, marked as not yet
          reviewed. Drafts are prepared with AI assistance; every source is opened and checked, and
          each profile shows the date it was last reviewed. Profiles are re-checked at least once a year.
        </p>

        <h2 className="font-display text-xl font-bold text-gray-900 mt-8">Corrections and responses</h2>
        <p className="mt-2">
          Anyone, including the funder named, can request a correction through the{' '}
          <Link href="/#contact" className="text-accent underline underline-offset-2">contact form</Link>. Requests that
          point to a factual error with evidence are answered within 30 days. Corrections are made openly, with a dated
          note on the profile. A funder may also submit a short factual response, which will be linked from its profile.
        </p>
      </main>
    </>
  );
}
