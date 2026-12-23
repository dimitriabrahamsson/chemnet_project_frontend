'use client';

import Navigation from '@/components/Navigation';
import FundingTable from '../../components/FundingTable';

export default function FundingPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <div className="max-w-[1960px] mx-auto px-4 sm:px-8 py-8">
        <div className="mb-8 max-w-3xl">
          <p className="text-sm font-semibold tracking-widest uppercase text-accent mb-2">Funding table</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-ink mb-3">The periodic table of research funders</h1>
          <p className="text-lg text-gray-600">
            Who pays for the chemistry research in this database, grouped like the elements.
          </p>
        </div>

        <FundingTable />

        <div className="mt-12 max-w-4xl bg-white border border-rule rounded-lg p-6">
          <h2 className="font-display text-xl font-bold text-ink mb-3">About the funder types</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-gray-700">
            <dt className="font-semibold text-ink">Government</dt>
            <dd>National, regional and intergovernmental agencies, ministries and research councils.</dd>
            <dt className="font-semibold text-ink">University</dt>
            <dd>Universities and their own research funds and laboratories.</dd>
            <dt className="font-semibold text-ink">Foundation</dt>
            <dd>Research foundations, learned societies and philanthropies.</dd>
            <dt className="font-semibold text-ink">Industry: corporate</dt>
            <dd>A company&apos;s own money, including state-owned companies and utilities.</dd>
            <dt className="font-semibold text-ink">Industry: industry-backed</dt>
            <dd>
              Trade associations, industry research institutes and corporate foundations. They are funded mainly by an
              industry and can act on its behalf.
            </dd>
          </dl>
          <p className="mt-4 text-sm text-gray-600">
            Families (the columns) group similar funders for this table only. Funder data comes from each
            paper&apos;s CrossRef record and starts in 2014.
          </p>
        </div>
      </div>
    </div>
  );
}
