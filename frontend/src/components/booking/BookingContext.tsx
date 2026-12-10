'use client';

import { createContext, useContext, useState } from 'react';
import type { PassengerInput } from '@/types/flight-bookings';

interface BookingState {
  passengers: PassengerInput[];
  setPassengers: (p: PassengerInput[]) => void;
}

const BookingContext = createContext<BookingState | null>(null);

export function BookingProvider({ children }: { children: React.ReactNode }) {
  const [passengers, setPassengers] = useState<PassengerInput[]>([]);
  return (
    <BookingContext.Provider value={{ passengers, setPassengers }}>
      {children}
    </BookingContext.Provider>
  );
}

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error('useBooking must be used inside BookingProvider');
  return ctx;
}