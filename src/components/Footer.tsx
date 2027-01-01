import Link from 'next/link';
import { journalsLabel, yearRange } from '@/constants/coverage';

export default function Footer() {
  return (
    <footer className="bg-ink text-[#D6DBE6]">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-12 flex flex-wrap justify-between gap-8 text-sm leading-relaxed">
        <div className="flex-[1_1_380px]">
          <p className="font-display text-xl font-bold text-white mb-2">Chemical Funding Atlas</p>
          <p>
            Data: {journalsLabel()}, {yearRange()}. Funder names from each paper&apos;s CrossRef record (OpenAlex where CrossRef has none),
            classified by the project team.
          </p>
        </div>
        <div className="flex-[1_1_260px]">
          <p className="text-white font-semibold mb-2">How funders are classified</p>
          <p>
            Government, university, foundation, corporate or industry-backed. Classification is ongoing and
            some funders may be misclassified.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-col gap-1.5">
          <Link href="/#methods" className="text-white underline underline-offset-2 hover:text-blue-100">Methods</Link>
          <Link href="/methods/industry-affiliations" className="text-white underline underline-offset-2 hover:text-blue-100">Industry-affiliated authors</Link>
          <Link href="/editorial-policy" className="text-white underline underline-offset-2 hover:text-blue-100">Editorial policy</Link>
          <Link href="/#contact" className="text-white underline underline-offset-2 hover:text-blue-100">Report a data error</Link>
          <Link href="/#contact" className="text-white underline underline-offset-2 hover:text-blue-100">Contact</Link>
        </nav>
      </div>
    </footer>
  );
}
