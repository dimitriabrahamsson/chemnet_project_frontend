import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Data Charts' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
