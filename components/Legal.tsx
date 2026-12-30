import Link from 'next/link';
import Footer from '@/components/Footer';

export function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-14">
      <Link href="/" className="text-xs font-semibold text-fuchsia-300 transition hover:text-fuchsia-200">
        ← Back to Plug AI
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold">{title}</h1>
      <p className="mt-1 text-xs text-zinc-500">Last updated: {updated}</p>
      <div className="mt-6 text-sm leading-relaxed text-zinc-300 [&_b]:font-semibold [&_b]:text-white">
        {children}
      </div>
      <Footer />
    </main>
  );
}

export function S({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-lg font-bold text-white">{children}</h2>;
}

export function U({ children }: { children: React.ReactNode }) {
  return <p className="mt-3">{children}</p>;
}
