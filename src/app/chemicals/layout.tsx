import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Chemical Search' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
