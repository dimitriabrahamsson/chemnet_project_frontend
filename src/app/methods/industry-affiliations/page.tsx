import type { Metadata } from 'next';
import Link from 'next/link';
import Navigation from '@/components/Navigation';

export const metadata: Metadata = { title: 'How we identify industry-affiliated authors' };

export default function IndustryAffiliationMethodsPage() {
  return (
    <>
      <Navigation />
      <main className="max-w-3xl mx-auto px-4 py-10 text-gray-800 leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-gray-900">How we identify industry-affiliated authors</h1>
        <p className="mt-4">
          A study can be tied to industry without naming industry as a funder: one or more of its authors can work for a
          company or for an organisation that industry funds. We show this next to funding, so readers see both kinds of
          tie. Each study falls into one of four groups:
        </p>
        <ul className="mt-2 list-disc pl-6 space-y-1">
          <li><strong>Industry funder and industry-affiliated author</strong>: both are found.</li>
          <li><strong>Industry funder only</strong>: a corporate or industry-backed funder is named, and no author lists an industry affiliation.</li>
          <li><strong>Industry-affiliated author only</strong>: an author lists an industry affiliation, and no industry funder is named.</li>
          <li><strong>Neither found</strong>.</li>
        </ul>

        <h2 className="font-display text-xl font-bold text-gray-900 mt-8">What counts as an industry affiliation</h2>
        <p className="mt-2">
          We use the same two types as for funders. <strong>Corporate</strong> means a company, including state-owned
          companies and publicly owned utilities. <strong>Industry-backed</strong> means an organisation funded mainly by an
          industry, such as a trade association (the American Chemistry Council, Cefic, the American Petroleum Institute) or
          an industry research institute (the Electric Power Research Institute, the Health Effects Institute, ECETOC).
        </p>
        <p className="mt-2">
          Each organisation is also placed in a family, such as oil and gas, chemicals, or consulting, engineering and testing.
          A consultancy, a contract laboratory or an instrument maker is a company, but it is a different kind of tie from a
          chemical producer, so the family is always shown with the name.
        </p>

        <h2 className="font-display text-xl font-bold text-gray-900 mt-8">How affiliations are read</h2>
        <ol className="mt-2 list-decimal pl-6 space-y-1">
          <li>We take each author&apos;s affiliation as the paper lists it in the publisher&apos;s metadata.</li>
          <li>We split it into organisations at semicolons, at &ldquo;, and&rdquo;, and where one address ends and the next organisation begins.</li>
          <li>
            An organisation is industry when it matches a reviewed list of about 200 companies and industry-backed bodies,
            or when its name carries a company legal form such as Inc., Ltd., LLC, GmbH, Corporation or Co., Ltd.
          </li>
          <li>
            An organisation is not counted when the same unit names a university, hospital, government body, national
            laboratory, public research centre or non-profit. This keeps out public research centres that are legally
            companies (for example Forschungszentrum Jülich GmbH or New Zealand&apos;s Crown research institutes) and
            university units named after a company (for example the BP Institute at the University of Cambridge).
          </li>
        </ol>
        <p className="mt-2">
          The full list of organisations found, with an example affiliation for each, is available on request through the{' '}
          <Link href="/#contact" className="text-accent underline underline-offset-2">contact form</Link>.
        </p>

        <h2 className="font-display text-xl font-bold text-gray-900 mt-8">What this does and does not show</h2>
        <ul className="mt-2 list-disc pl-6 space-y-1">
          <li>It shows that an author listed an industry affiliation on the paper. That is a fact about the paper.</li>
          <li>
            It does not show what that author contributed, whether the results or their interpretation were affected, or
            whether the tie was declared in the paper&apos;s competing-interest statement. Those statements are often behind
            a paywall and are not in the data we use, so we do not report on them.
          </li>
          <li>Readers should read the paper itself before drawing conclusions about any one study.</li>
        </ul>

        <h2 className="font-display text-xl font-bold text-gray-900 mt-8">Known limits</h2>
        <ul className="mt-2 list-disc pl-6 space-y-1">
          <li>
            Before about 2011, most papers&apos; metadata repeats one combined affiliation for every author. For those papers
            we can tie the organisation to the study but not to a named author, and the site says so.
          </li>
          <li>Companies whose names carry no legal form and are not on the list can be missed, so the counts are a lower bound.</li>
          <li>Affiliations are as listed at publication. An author who moved to or from industry later is not counted.</li>
          <li>Funding information is sparse before 2014, so industry funding is undercounted for those years; authorship is not.</li>
        </ul>

        <h2 className="font-display text-xl font-bold text-gray-900 mt-8">Corrections</h2>
        <p className="mt-2">
          If an affiliation is classified wrongly, tell us through the{' '}
          <Link href="/#contact" className="text-accent underline underline-offset-2">contact form</Link>. Corrections
          follow our <Link href="/editorial-policy" className="text-accent underline underline-offset-2">editorial policy</Link>.
        </p>
      </main>
    </>
  );
}
