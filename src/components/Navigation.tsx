'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/chemicals', label: 'Chemicals' },
  { href: '/companies', label: 'Funding Sources' },
  { href: '/universities', label: 'Universities' },
  { href: '/researchers', label: 'Researchers' },
  { href: '/funding', label: 'Funding Table' },
  { href: '/dashboard', label: 'Data Charts' },
];

export default function Navigation() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  const linkClass = (href: string, mobile = false) => {
    const active = isActive(href);
    const base = mobile ? 'block px-3 py-2 rounded-md' : 'py-5 border-b-2';
    if (active) {
      return `${base} font-semibold text-ink ${mobile ? 'bg-paper-dark' : 'border-accent'}`;
    }
    return `${base} text-ink-soft hover:text-ink ${mobile ? 'hover:bg-paper-dark' : 'border-transparent hover:border-rule'}`;
  };

  return (
    <nav className="bg-paper/95 backdrop-blur border-b border-rule sticky top-0 z-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-8">
        <div className="flex justify-between items-center h-16">
          <Link href="/" className="font-display text-[22px] font-bold tracking-tight text-ink" aria-label="Chemical Funding Atlas, home">
            Chemical Funding <span className="text-accent">Atlas</span>
          </Link>
          <div className="hidden lg:flex space-x-6 h-16 items-center text-[15px]">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={linkClass(link.href)}
                aria-current={isActive(link.href) ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <button
            type="button"
            className="lg:hidden p-2 rounded-md text-ink hover:bg-paper-dark"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
        {menuOpen && (
          <div className="lg:hidden pb-3 space-y-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={linkClass(link.href, true)}
                aria-current={isActive(link.href) ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
