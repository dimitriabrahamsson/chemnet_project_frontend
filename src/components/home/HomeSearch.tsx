'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/constants/buttons';

const SCOPES = [
  { value: '/chemicals', label: 'Chemicals', placeholder: 'Search a chemical, e.g. PFOA, bisphenol A, glyphosate' },
  { value: '/companies', label: 'Funding sources', placeholder: 'Search a funder, e.g. Chevron, National Science Foundation' },
  { value: '/universities', label: 'Universities', placeholder: 'Search a university, e.g. Yale University' },
  { value: '/researchers', label: 'Researchers', placeholder: 'Search a researcher by name' },
];

const EXAMPLES = [
  { label: 'PFOA', href: '/chemicals?q=PFOA' },
  { label: 'bisphenol A', href: '/chemicals?q=bisphenol%20A' },
  { label: 'glyphosate', href: '/chemicals?q=glyphosate' },
  { label: 'American Chemistry Council', href: '/companies?q=American%20Chemistry%20Council' },
];

export default function HomeSearch() {
  const router = useRouter();
  const [scope, setScope] = useState(SCOPES[0].value);
  const [term, setTerm] = useState('');
  const placeholder = SCOPES.find((s) => s.value === scope)?.placeholder ?? '';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = term.trim();
    if (q) router.push(`${scope}?q=${encodeURIComponent(q)}`);
  };

  return (
    <div>
      <form
        onSubmit={submit}
        role="search"
        className="bg-white border border-[#D9D4CA] rounded-md p-2 flex flex-wrap gap-2 shadow-[0_1px_2px_rgba(20,33,61,0.06)]"
      >
        <label htmlFor="home-scope" className="sr-only">Search in</label>
        <select
          id="home-scope"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          className="text-base text-ink bg-paper-dark rounded px-4 min-h-[52px] border-0"
        >
          {SCOPES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <label htmlFor="home-q" className="sr-only">Search term</label>
        <input
          id="home-q"
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={placeholder}
          className="flex-[1_1_320px] min-w-0 text-[17px] px-3 min-h-[52px] text-ink bg-transparent outline-none placeholder:text-gray-500"
        />
        <button
          type="submit"
          className={`${PRIMARY_BUTTON} min-h-[52px] px-7`}
        >
          <Search size={18} aria-hidden="true" />
          Search
        </button>
      </form>
      <p className="mt-3.5 text-sm text-ink-soft">
        Try chemicals{' '}
        {EXAMPLES.filter((ex) => ex.href.startsWith('/chemicals')).map((ex, i) => (
          <span key={ex.href}>
            {i > 0 && ' · '}
            <Link href={ex.href} className="text-accent underline underline-offset-2 hover:text-accent-dark">{ex.label}</Link>
          </span>
        ))}
        {' '}or a funder{' '}
        {EXAMPLES.filter((ex) => !ex.href.startsWith('/chemicals')).map((ex, i) => (
          <span key={ex.href}>
            {i > 0 && ' · '}
            <Link href={ex.href} className="text-accent underline underline-offset-2 hover:text-accent-dark">{ex.label}</Link>
          </span>
        ))}
      </p>
    </div>
  );
}
