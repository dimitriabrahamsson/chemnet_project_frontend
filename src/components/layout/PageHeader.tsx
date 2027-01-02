/**
 * The top of a page in the site's Journal style: a small teal kicker, a
 * display headline and one line on what the page answers. Left-aligned, like
 * the Data Charts and Funding Table pages.
 */
export default function PageHeader({ kicker, title, lede }: { kicker: string; title: string; lede?: React.ReactNode }) {
  return (
    <header className="mb-8 max-w-3xl">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-accent">{kicker}</p>
      <h1 className="font-display text-4xl leading-tight text-ink sm:text-5xl">{title}</h1>
      {lede && <p className="mt-3 text-lg leading-relaxed text-gray-600">{lede}</p>}
    </header>
  );
}
