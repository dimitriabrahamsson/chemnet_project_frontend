// What the database covers. Update this list (and nothing else) when journals
// or years are added to the data: the homepage, footer and page description
// are written from it. `papers` = studies the site keeps (papers with authors),
// as /api/data-info/ reports per journal, so the homepage matches the charts.

export interface JournalCoverage {
  name: string;
  short: string;
  papers: number;
  firstYear: number;
  lastYear: number;
  /** Publisher, when not the American Chemical Society. */
  publisher?: string;
}

export const JOURNALS: JournalCoverage[] = [
  { name: "Environmental Science & Technology", short: "ES&T", papers: 36197, firstYear: 2002, lastYear: 2024 },
  { name: "ACS Omega", short: "ACS Omega", papers: 26243, firstYear: 2016, lastYear: 2024 },
  { name: "Journal of Agricultural and Food Chemistry", short: "J. Agric. Food Chem.", papers: 16855, firstYear: 2014, lastYear: 2024 },
  { name: "Energy & Fuels", short: "Energy Fuels", papers: 14419, firstYear: 2014, lastYear: 2024 },
  { name: "Environmental Health Perspectives", short: "EHP", papers: 2798, firstYear: 2014, lastYear: 2024, publisher: "NIEHS" },
  { name: "Chemical Research in Toxicology", short: "Chem. Res. Toxicol.", papers: 2486, firstYear: 2014, lastYear: 2024 },
  { name: "Environmental Science & Technology Letters", short: "ES&T Letters", papers: 1491, firstYear: 2014, lastYear: 2024 },
  { name: "ACS ES&T Water", short: "ES&T Water", papers: 1405, firstYear: 2021, lastYear: 2024 },
  { name: "ACS ES&T Engineering", short: "ES&T Engineering", papers: 814, firstYear: 2021, lastYear: 2024 },
  { name: "ACS ES&T Air", short: "ES&T Air", papers: 149, firstYear: 2024, lastYear: 2024 },
  { name: "ACS Environmental Au", short: "Environ. Au", papers: 123, firstYear: 2021, lastYear: 2024 },
];

export const TOTAL_PAPERS = JOURNALS.reduce((sum, j) => sum + j.papers, 0);
export const FIRST_YEAR = Math.min(...JOURNALS.map((j) => j.firstYear));
export const LAST_YEAR = Math.max(...JOURNALS.map((j) => j.lastYear));

export const formatCount = (n: number) => n.toLocaleString("en-US");

/** "Environmental Science & Technology" or "ES&T, Chem. Res. Toxicol. and 2 more". */
export function journalNames(style: "full" | "short" = "full"): string {
  const names = JOURNALS.map((j) => (style === "full" ? j.name : j.short));
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** "13 journals (12 from the American Chemical Society, plus EHP)"; the plain
 * journal list while there are only a few. */
export function journalsLabel(): string {
  if (JOURNALS.length <= 3) return journalNames();
  const others = JOURNALS.filter((j) => j.publisher);
  const acs = JOURNALS.length - others.length;
  if (!others.length) return `${JOURNALS.length} American Chemical Society journals`;
  return `${JOURNALS.length} journals (${acs} from the American Chemical Society, plus ${others
    .map((j) => j.short)
    .join(", ")})`;
}

/** "2002–2024", or "2002–24" when short. */
export function yearRange(short = false): string {
  const last = short ? String(LAST_YEAR).slice(2) : String(LAST_YEAR);
  return `${FIRST_YEAR}–${last}`;
}

/** Sentence fragment naming each journal with its years, for the methods text. */
export function journalCoverageText(): string {
  const parts = JOURNALS.map((j) =>
    j.firstYear === j.lastYear ? `${j.name} (${j.firstYear})` : `${j.name} (${j.firstYear}–${j.lastYear})`,
  );
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}
