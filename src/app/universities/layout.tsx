import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'University Search' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
