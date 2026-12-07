import Link from 'next/link';
import { Plane } from 'lucide-react';

const GROUPS = [
  {
    title: 'Explore',
    links: [
      ['/flights/search', 'Flights'],
      ['/hotels/search', 'Hotels'],
      ['/itineraries/public', 'Itineraries'],
      ['/blog', 'Blog'],
    ],
  },
  {
    title: 'Your trips',
    links: [
      ['/bookings/flights', 'Flight bookings'],
      ['/bookings/hotels', 'Hotel bookings'],
      ['/itineraries', 'My itineraries'],
    ],
  },
];

export function Footer() {
  return (
    <footer className="on-dark mt-auto bg-primary-900 text-primary-100">
      <div className="container-page flex flex-col gap-8 py-10 md:flex-row md:justify-between">
        <div className="max-w-xs">
          <p className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Plane className="h-5 w-5 text-accent-400" aria-hidden /> Travel Booking
          </p>
          <p className="mt-2 text-sm">Flights, hotels, itineraries and travel stories in one place.</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:gap-16">
          {GROUPS.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <p className="mb-2 text-sm font-semibold text-white">{group.title}</p>
              <ul className="text-sm">
                {group.links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="inline-block py-1 hover:text-white hover:underline">{label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
    </footer>
  );
}
