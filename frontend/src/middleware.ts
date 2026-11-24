import { NextResponse, type NextRequest } from 'next/server';

/**
 * Route protection by role (ACC-11).
 * This is a client-fetch-agnostic guard: it only checks that the user
 * has an access_token cookie before allowing access to protected routes.
 * The actual role check happens in the layouts (via useAuth) because the
 * cookie is httpOnly and cannot be parsed here.
 *
 * Why? The access_token is httpOnly (ACC-19) — middleware cannot read the
 * user's role from it without verifying the JWT, which is slow and not
 * appropriate for edge middleware. So:
 *   - Middleware blocks UNAUTHENTICATED users from protected routes.
 *   - Layouts block WRONG-ROLE users from role-specific routes.
 */

const PROTECTED_PREFIXES = [
  '/profile',
  '/bookings',
  '/itineraries',
  '/notifications',
  '/admin',
  '/moderator',
];

const AUTH_ROUTES = ['/login', '/register'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasToken = req.cookies.has('access_token');

  // Redirect logged-in users away from auth pages
  if (hasToken && AUTH_ROUTES.some((r) => pathname.startsWith(r))) {
    return NextResponse.redirect(new URL('/', req.url));
  }

  // Redirect guests away from protected pages
  const isProtected = PROTECTED_PREFIXES.some((p) =>
    pathname.startsWith(p),
  );
  if (!hasToken && isProtected) {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', pathname);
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