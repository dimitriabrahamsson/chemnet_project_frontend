// What the database covers. Update this list (and nothing else) when journals
// or years are added to the data: the homepage, footer and page description
// are written from it.

export interface JournalCoverage {
  name: string;
  short: string;
  papers: number;
  firstYear: number;
  lastYear: number;
}

export const JOURNALS: JournalCoverage[] = [
  { name: "Environmental Science & Technology", short: "ES&T", papers: 37284, firstYear: 2002, lastYear: 2024 },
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

/** "2002–2024", or "2002–24" when short. */
export function yearRange(short = false): string {
  const last = short ? String(LAST_YEAR).slice(2) : String(LAST_YEAR);
  return `${FIRST_YEAR}–${last}`;
}

/** Sentence fragment naming each journal with its years, for the methods text. */
export function journalCoverageText(): string {
  const parts = JOURNALS.map((j) => `${j.name} (${j.firstYear}–${j.lastYear})`);
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}
