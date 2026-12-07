import { NextResponse, type NextRequest } from 'next/server';

/**
 * Route protection by role (ACC-11).
 * Middleware blocks UNAUTHENTICATED users from protected routes; the layouts
 * block WRONG-ROLE users, because the httpOnly cookie cannot be read here.
 */

const PROTECTED_PREFIXES = [
  '/profile',
  '/bookings',
  '/itineraries',
  '/notifications',
  '/favourites',
  '/admin',
  '/moderator',
];

// Booking flow pages: /flights/<id>/book/... and /hotels/<id>/book/...
// (public search and details pages stay open). /bookings/hotels is covered by '/bookings'.
const PROTECTED_PATTERNS = [/^\/flights\/[^/]+\/book/, /^\/hotels\/[^/]+\/book/];

// Public itinerary search and detail pages are open to guests (ITN-21), even though they
// sit under the protected '/itineraries' prefix. Cloning (/itineraries/public/<id>/clone) stays protected.
const PUBLIC_EXCEPTIONS = [/^\/itineraries\/public\/?$/, /^\/itineraries\/public\/[^/]+\/?$/];

const AUTH_ROUTES = ['/login', '/register'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasToken = req.cookies.has('access_token');

  // Redirect logged-in users away from auth pages
  if (hasToken && AUTH_ROUTES.some((r) => pathname.startsWith(r))) {
    return NextResponse.redirect(new URL('/', req.url));
  }

  // Redirect guests away from protected pages
  const isProtected =
    !PUBLIC_EXCEPTIONS.some((re) => re.test(pathname)) &&
    (PROTECTED_PREFIXES.some((p) => pathname.startsWith(p)) ||
      PROTECTED_PATTERNS.some((re) => re.test(pathname)));
  if (!hasToken && isProtected) {
    const url = new URL('/login', req.url);
    // Keep the query (dates, rooms, guests) so login returns to the same action (ACC-10)
    url.searchParams.set('next', pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Run on all routes except static files and Next internals
    '/((?!_next/static|_next/image|favicon.ico|uploads).*)',
  ],
};