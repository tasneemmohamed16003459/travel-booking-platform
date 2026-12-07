import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ToastProvider } from '@/components/ui/Toast';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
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
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-[var(--background)] text-text antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}