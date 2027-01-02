import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { snapshotKey } from "@/services/snapshot";
import Navigation from "@/components/Navigation";
import ContactForm from "@/components/ContactForm";
import HomeSearch from "@/components/home/HomeSearch";
import { CATEGORY_COLORS, formatCategoryDisplayName } from "@/constants/categories";
import { JOURNALS, TOTAL_PAPERS, formatCount, journalNames, yearRange } from "@/constants/coverage";

/** Share of all studies with an industry funder or an industry-affiliated author, from the
 * chart snapshot the backend exports (public/snapshot/); null when the file is missing. */
function industryTieShare(): number | null {
  try {
    const file = path.join(process.cwd(), "public", "snapshot", `${snapshotKey("industry-ties/")}.json`);
    const data = JSON.parse(fs.readFileSync(file, "utf8")) as { studies?: number; groups?: Record<string, number> };
    const g = data.groups;
    if (!data.studies || !g) return null;
    return ((g.both + g.funded + g.authored) / data.studies) * 100;
  } catch {
    return null;
  }
}

function stats() {
  const tieShare = industryTieShare();
  return [
    { label: "Papers indexed", value: formatCount(TOTAL_PAPERS) },
    { label: "Years", value: yearRange(true) },
    JOURNALS.length === 1
      ? { label: "Journal", value: JOURNALS[0].short }
      : { label: "ACS journals", value: String(JOURNALS.length) },
    tieShare === null
      ? { label: "Funder types", value: "5" }
      : { label: "With an industry tie", value: `${tieShare.toFixed(1)}%` },
  ];
}

const TOOLS = [
  { href: "/chemicals", title: "Chemicals", text: "Who funded the studies of a chemical, and where the work was done." },
  { href: "/companies", title: "Funding sources", text: "Every chemical, university and researcher a funder has supported." },
  { href: "/universities", title: "Universities", text: "An institution's funders and the chemicals its researchers study." },
  { href: "/researchers", title: "Researchers", text: "An author's collaborators, funders and topics across their papers." },
  { href: "/funding", title: "Funding table", text: "The largest funders by number of studies, by funder type." },
  { href: "/dashboard", title: "Data charts", text: "How often studies have industry ties, by chemical class, country and funder." },
];

export default function Home() {
  return (
    <div className="bg-paper">
      <Navigation />

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 pt-16 sm:pt-22 pb-14 flex flex-wrap gap-x-16 gap-y-10 items-end">
        <div className="flex-[999_1_560px] min-w-0">
          <p className="mb-5 text-[13px] font-semibold tracking-[0.12em] uppercase text-accent">
            A research database · {JOURNALS.length === 1 ? journalNames() : `${JOURNALS.length} ACS journals`}, {yearRange()}
          </p>
          <h1 className="text-[44px] sm:text-[64px] leading-[1.04] text-ink">
            Who funds the science
            <br className="hidden sm:block" /> on the chemicals around us?
          </h1>
          <p className="mt-6 max-w-[620px] text-lg sm:text-[19px] leading-relaxed text-ink-soft">
            Trace the funders, universities and researchers behind every chemical studied in {formatCount(TOTAL_PAPERS)} papers, and see
            which of those studies have industry funding or industry-affiliated authors.
          </p>
        </div>
        <dl className="flex-[1_1_260px] grid grid-cols-2 gap-x-8 gap-y-6 border-t border-ink pt-5">
          {stats().map((s) => (
            <div key={s.label}>
              <dt className="text-[13px] text-ink-soft">{s.label}</dt>
              <dd className="mt-1 font-mono text-[26px] whitespace-nowrap">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="Search" className="max-w-6xl mx-auto px-4 sm:px-8 pb-20">
        <HomeSearch />
      </section>

      {/* Tools */}
      <section className="border-t border-rule bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-16">
          <h2 className="text-[32px] mb-8">Explore the network</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] border-t border-rule">
            {TOOLS.map((tool, i) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group block py-7 pr-7 border-b border-rule text-ink"
              >
                <p className="font-mono text-[13px] text-accent">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-2 mb-1.5 text-xl font-bold group-hover:text-accent">{tool.title}</h3>
                <p className="text-[15px] leading-relaxed text-ink-soft">{tool.text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Classification */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 flex flex-wrap gap-12">
        <div className="flex-[1_1_420px] min-w-0">
          <h2 className="text-[32px] mb-4">How funders are classified</h2>
          <p className="text-base leading-relaxed text-ink-soft">
            Each funder named in a paper&apos;s acknowledgments is assigned one of five types. Warm colors mark money
            that comes from industry; cool colors mark public and academic sources. The classification is still being
            refined, so some funders may be misclassified.
          </p>
        </div>
        <ul className="flex-[1_1_420px] grid grid-cols-2 gap-x-6 gap-y-3.5 text-[15px] content-start">
          {Object.keys(CATEGORY_COLORS).map((key) => (
            <li key={key} className="flex items-center gap-2.5">
              <span className="w-3.5 h-3.5 rounded-[3px] shrink-0" style={{ backgroundColor: CATEGORY_COLORS[key] }} />
              {formatCategoryDisplayName(key)}
            </li>
          ))}
        </ul>
      </section>

      {/* Methods */}
      <section id="methods" className="border-t border-rule bg-white scroll-mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-16 flex flex-wrap gap-12">
          <div className="flex-[1_1_300px]">
            <h2 className="text-[32px] mb-4">Data &amp; methods</h2>
            <p className="text-base leading-relaxed text-ink-soft">
              What the database covers, where it comes from, and how to read the charts.
            </p>
          </div>
          <div className="flex-[2_1_560px] grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-8">
            <div className="border-t border-ink pt-4">
              <h3 className="text-lg font-bold mb-2">Data sources</h3>
              <p className="text-[15px] leading-relaxed text-ink-soft">
                Every research paper in {JOURNALS.length === 1 ? "one" : JOURNALS.length} American Chemical Society{" "}
                {JOURNALS.length === 1 ? "journal" : "journals"}: {formatCount(TOTAL_PAPERS)} papers. Funding information is available
                mainly from 2014 on. Percentages on this site cover these journals only; more will be added.
              </p>
              <table className="mt-4 w-full text-[13px] text-ink-soft">
                <thead className="sr-only">
                  <tr><th scope="col">Journal</th><th scope="col">Years</th><th scope="col">Papers</th></tr>
                </thead>
                <tbody>
                  {JOURNALS.map((j) => (
                    <tr key={j.name} className="border-t border-rule/70 align-baseline">
                      <th scope="row" className="py-1.5 pr-3 text-left font-normal text-ink">{j.name}</th>
                      <td className="py-1.5 pr-3 whitespace-nowrap font-mono">{j.firstYear === j.lastYear ? j.firstYear : `${j.firstYear}–${String(j.lastYear).slice(2)}`}</td>
                      <td className="py-1.5 text-right whitespace-nowrap font-mono">{formatCount(j.papers)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-ink pt-4">
              <h3 className="text-lg font-bold mb-2">How the connections work</h3>
              <p className="text-[15px] leading-relaxed text-ink-soft">
                Search a chemical, funder, university or researcher to see everything that appears in the same studies.
                For example, search a chemical to see who funded its studies, or a funder to see the chemicals its
                studies covered. Results open as a ranked chart, with flow and network views a tab away.
              </p>
            </div>
            <div className="border-t border-ink pt-4">
              <h3 className="text-lg font-bold mb-2">Industry-affiliated authors</h3>
              <p className="text-[15px] leading-relaxed text-ink-soft">
                Industry ties are not only funding. Every search also shows how many studies have an author who lists a
                company or industry-backed organization as an affiliation, with or without industry funding.{' '}
                <Link href="/methods/industry-affiliations" className="text-accent underline underline-offset-2">How we identify them</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="max-w-6xl mx-auto px-4 sm:px-8 py-16 scroll-mt-16">
        <div className="max-w-3xl">
          <h2 className="text-[32px] mb-4">Get in touch</h2>
          <p className="text-lg leading-relaxed text-ink-soft mb-8">
            Have a question, or spotted something in the data that looks wrong? Send us a message and we&apos;ll
            respond as soon as possible.
          </p>
          <div className="bg-white border border-rule rounded-lg p-6 sm:p-8">
            <ContactForm />
          </div>
        </div>
      </section>
    </div>
  );
}
