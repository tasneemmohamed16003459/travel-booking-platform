/**
 * Central API client.
 * - Always sends cookies (credentials: 'include') — ACC-19.
 * - Normalizes errors into a single ApiError shape — GEN-16.
 * - Never stores tokens in JS (no localStorage / sessionStorage).
 */

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export type ApiOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  /** Query params — undefined / null entries are dropped. */
  query?: Record<string, string | number | boolean | undefined | null>;
};

function buildUrl(path: string, query?: ApiOptions['query']) {
  const url = new URL(path.startsWith('http') ? path : `${API_BASE}${path}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === '') continue;
      url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

async function request<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const { body, query, headers, ...rest } = opts;

  const res = await fetch(buildUrl(path, query), {
    ...rest,
    credentials: 'include', // always send cookies for auth
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    // Do NOT cache by default; per-page ISR can override.
    cache: 'no-store',
  });

  const text = await res.text();
  const data = text ? safeParse(text) : null;

  if (!res.ok) {
    const payload = data && typeof data === 'object'
      ? data as { message?: unknown }
      : null;
    const errorMessage = payload?.message;
    const message = Array.isArray(errorMessage)
      ? errorMessage.filter((item): item is string => typeof item === 'string').join(', ')
      : typeof errorMessage === 'string'
        ? errorMessage
        : `Request failed with status ${res.status}`;
    throw new ApiError(
      message,
      res.status,
      data,
    );
  }

  return data as T;
}

function safeParse(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export const api = {
  get: <T>(path: string, opts?: Omit<ApiOptions, 'body'>) =>
    request<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: ApiOptions) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, opts?: ApiOptions) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown, opts?: ApiOptions) =>
    request<T>(path, { ...opts, method: 'PUT', body }),
  delete: <T>(path: string, body?: unknown, opts?: ApiOptions) =>
    request<T>(path, { ...opts, method: 'DELETE', body }),
};
