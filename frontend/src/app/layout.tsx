import type { Metadata } from 'next';
import { Bricolage_Grotesque, Inter } from 'next/font/google';
import { ToastProvider } from '@/components/ui/Toast';
import { TableCardLabels } from '@/components/ui/TableCardLabels';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

// Headings only (see --font-display)
const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-bricolage',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3001'),
  title: 'Travel Booking — Plan, Book, Explore',
  description:
    'Plan your trip, book flights and hotels, build day-by-day itineraries, and share your travel stories.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${bricolage.variable}`}>
      <body className="flex min-h-screen flex-col bg-[var(--background)] text-text antialiased">
        <ToastProvider>{children}</ToastProvider>
        <TableCardLabels />
      </body>
    </html>
  );
}