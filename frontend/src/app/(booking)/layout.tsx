'use client';

import { Footer } from '@/components/ui/Footer';
import { Navbar } from '@/components/ui/Navbar';
import { ProtectedRoute } from '@/components/ui/ProtectedRoute';

export default function BookingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <ProtectedRoute>
        <main className="container-page py-8">{children}</main>
      </ProtectedRoute>
      <Footer />
    </>
  );
}