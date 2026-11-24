'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Plane,
  Hotel,
  FileText,
  Flag,
  Calendar,
  User as UserIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types/auth';

interface Item {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const adminItems: Item[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/accounts', label: 'Accounts', icon: Users },
  { href: '/admin/bookings', label: 'Bookings', icon: Calendar },
  { href: '/admin/reports', label: 'Reports', icon: Flag },
  { href: '/admin/audit-logs', label: 'Audit logs', icon: FileText },
];

const airlineModItems: Item[] = [
  { href: '/moderator/airline', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/moderator/airline/flights', label: 'Flights', icon: Plane },
  { href: '/moderator/airline/policies', label: 'Policies', icon: FileText },
];

const hotelModItems: Item[] = [
  { href: '/moderator/hotel', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/moderator/hotel/rooms', label: 'Rooms', icon: Hotel },
  { href: '/moderator/hotel/reservations', label: 'Reservations', icon: Calendar },
  { href: '/moderator/hotel/policies', label: 'Policies', icon: FileText },
];

const travelerItems: Item[] = [
  { href: '/profile', label: 'Profile', icon: UserIcon },
  { href: '/itineraries', label: 'My itineraries', icon: Calendar },
  { href: '/bookings/flights', label: 'Flight bookings', icon: Plane },
  { href: '/bookings/hotels', label: 'Hotel bookings', icon: Hotel },
];

export function Sidebar({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const items =
    role === 'Admin'
      ? adminItems
      : role === 'Airline Moderator'
        ? airlineModItems
        : role === 'Hotel Moderator'
          ? hotelModItems
          : travelerItems;

  return (
    <aside className="w-64 shrink-0 border-r border-border-subtle bg-surface">
      <nav className="flex flex-col gap-1 p-4">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== '/' && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded px-3 py-2 text-sm transition-colors',
                active
                  ? 'bg-primary-100 text-primary-800 font-medium'
                  : 'text-text-muted hover:bg-primary-50 hover:text-text',
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}