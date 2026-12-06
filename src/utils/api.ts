export class ApiError extends Error {
  status: number;
  missingConfig?: string[];

  constructor(message: string, status = 500, missingConfig?: string[]) {
    super(message);
    this.status = status;
    this.missingConfig = missingConfig;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\\/+$/, '');
  const requestUrl = apiBaseUrl
    ? `${apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`
    : path;

  let res: Response;
  try {
    res = await fetch(requestUrl, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the Lionheart server. Please check your internet connection and try again.',
      0
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed (${res.status})`,
      res.status,
      data?.missingConfig
    );
  }
  return data as T;
}

export function formatGHS(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  return `GHS ${num.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
