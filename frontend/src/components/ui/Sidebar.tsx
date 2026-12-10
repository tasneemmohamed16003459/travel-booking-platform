'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Building2,
  Plane,
  Hotel,
  FileText,
  Flag,
  Calendar,
  CalendarDays,
  Briefcase,
  Luggage,
  MessageSquare,
  Heart,
  ChartColumn,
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
  { href: '/admin/analytics', label: 'Analytics', icon: ChartColumn },
  { href: '/admin/accounts', label: 'Accounts', icon: Users },
  { href: '/admin/providers', label: 'Providers', icon: Building2 },
  { href: '/admin/bookings', label: 'Bookings', icon: Calendar },
  { href: '/admin/reports', label: 'Reports', icon: Flag },
  { href: '/admin/audit-logs', label: 'Audit logs', icon: FileText },
];

const airlineModItems: Item[] = [
  { href: '/moderator/airline/profile', label: 'Profile', icon: Briefcase },
  { href: '/moderator/airline/flights', label: 'Flights', icon: Plane },
  { href: '/moderator/airline/baggage-policy', label: 'Baggage policy', icon: Luggage },
  { href: '/moderator/airline/cancellation-policy', label: 'Cancellation policy', icon: FileText },
];

const hotelModItems: Item[] = [
  { href: '/moderator/hotel/profile', label: 'Profile', icon: Briefcase },
  { href: '/moderator/hotel/rooms', label: 'Rooms', icon: Hotel },
  { href: '/moderator/hotel/availability', label: 'Availability', icon: CalendarDays },
  { href: '/moderator/hotel/reservations', label: 'Reservations', icon: Calendar },
  { href: '/moderator/hotel/reviews', label: 'Reviews', icon: MessageSquare },
  { href: '/moderator/hotel/policies', label: 'Policies', icon: FileText },
];

const travelerItems: Item[] = [
  { href: '/profile', label: 'Profile', icon: UserIcon },
  { href: '/itineraries', label: 'My itineraries', icon: Calendar },
  { href: '/favourites', label: 'My favourites', icon: Heart },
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
  // The most specific link that matches the current page is the active one,
  // so /admin/audit-logs highlights "Audit logs" and not also "Overview" (/admin)
  const activeHref = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <aside className="w-full shrink-0 self-start rounded-md border border-border-subtle bg-surface shadow-card lg:sticky lg:top-24 lg:w-60">
      <nav className="flex flex-row gap-1 overflow-x-auto p-2 md:flex-wrap lg:flex-col lg:flex-nowrap lg:p-3">
        {items.map((item) => {
          const active = item.href === activeHref;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded px-3 py-2 text-sm transition-colors lg:gap-3',
                active
                  ? 'bg-primary-500 text-text-inverse font-medium'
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
