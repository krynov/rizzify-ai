import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-white/10 pb-10 pt-6">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 px-4 text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-zinc-400">
          <Link href="/privacy" className="transition hover:text-fuchsia-300">Privacy Policy</Link>
          <span className="text-zinc-700">•</span>
          <Link href="/terms" className="transition hover:text-fuchsia-300">Terms of Service</Link>
          <span className="text-zinc-700">•</span>
          <Link href="/refund" className="transition hover:text-fuchsia-300">Refund Policy</Link>
        </div>
        <p className="text-[11px] text-zinc-600">
          For entertainment and communication assistance only.
        </p>
        <p className="text-[11px] text-zinc-600">
          © {new Date().getFullYear()} Plug AI · Strictly 18+ · Screenshots and chats are processed in memory and never stored.
        </p>
      </div>
    </footer>
  );
}
