import 'server-only';
import { cookies } from 'next/headers';

/**
 * Headers for calling the backend from a Server Component.
 * The browser sends the httpOnly access_token cookie to the Next server (same host),
 * so we forward only that cookie to the API. Nothing is exposed to client JS.
 * Reading cookies makes the page dynamic, so callers sit behind a loading.tsx boundary.
 */
export async function serverAuth(): Promise<{ headers: Record<string, string> }> {
  const token = (await cookies()).get('access_token')?.value;
  return { headers: token ? { cookie: `access_token=${token}` } : {} };
}
