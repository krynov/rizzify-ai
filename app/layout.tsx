import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Plug AI — Never get left on read again',
  description: 'Upload a chat screenshot or dating profile bio and get instant, natural replies and openers powered by AI.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen text-white antialiased">
        {children}
      </body>
    </html>
  );
}
