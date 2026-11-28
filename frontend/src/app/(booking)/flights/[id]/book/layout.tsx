'use client';

import { BookingProvider } from '@/components/booking/BookingContext';

export default function BookFlowLayout({ children }: { children: React.ReactNode }) {
  return <BookingProvider>{children}</BookingProvider>;
}