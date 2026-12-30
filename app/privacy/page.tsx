import Link from 'next/link';
import Footer from '@/components/Footer';

export const metadata = { title: 'Privacy Policy — Plug AI' };

const H = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mt-8 text-lg font-bold text-white">{children}</h2>
);

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-14">
      <Link href="/" className="text-xs font-semibold text-fuchsia-300 transition hover:text-fuchsia-200">← Back to Plug AI</Link>
      <h1 className="mt-3 text-3xl font-extrabold">Privacy Policy</h1>
      <p className="mt-1 text-xs text-zinc-500">Last updated: December 30, 2026</p>

      <div className="mt-6 space-y-1 text-sm leading-relaxed text-zinc-300">
        <H>1. What we collect</H>
        <p>
          Plug AI is designed so that we keep almost nothing. When you upload a chat screenshot or paste a bio,
          that content is sent <b>only</b> for the moment of processing and is <b>never stored</b> in any database,
          log or file on our servers.
        </p>
        <H>2. Screenshots & chat text</H>
        <p>
          Images are compressed in your browser (to roughly 800px width / 70% JPEG quality) before upload, arrive as
          Base64 in memory, are passed to our AI provider to generate your replies, and are discarded immediately
          after the response is returned. We do not save, review or share them.
        </p>
        <H>3. AI provider</H>
        <p>
          Message generation is handled by Google Gemini. When you use the app, the compressed screenshot or bio text
          and a short instruction are sent to that provider to produce your replies. Their handling of such data is
          described in Google&apos;s own privacy terms.
        </p>
        <H>4. Local storage</H>
        <p>
          Your free-reply credit count is stored locally in your browser (localStorage) on your own device. We use no
          accounts for the MVP, so we hold no name, email or payment information. If you clear your browser storage,
          your credits reset.
        </p>
        <H>5. Cookies & analytics</H>
        <p>
          The MVP does not set tracking cookies. Basic, non-identifying hosting analytics (request counts, performance)
          may be collected by our hosting provider.
        </p>
        <H>6. Children</H>
        <p>Plug AI is not intended for users under 18. We do not knowingly process data from minors.</p>
        <H>7. Contact</H>
        <p>Questions about this policy? Reach us at <span className="text-fuchsia-300">privacy@plugai.app</span>.</p>
      </div>
      <Footer />
    </main>
  );
}
