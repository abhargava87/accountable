// The one place the browser talks to the backend. Errors come back as ApiError (a rule refused the save)
// or BackendUnreachableError (nothing is answering on /api).

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export class BackendUnreachableError extends Error {
  constructor() {
    super("Accountable isn't running.");
    this.name = 'BackendUnreachableError';
  }
}

interface ValidationDetail {
  loc: (string | number)[];
  msg: string;
}

function isValidationList(detail: unknown): detail is ValidationDetail[] {
  return Array.isArray(detail) && detail.every((item) => typeof item === 'object' && item !== null && 'msg' in item);
}

async function parseBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

export async function request<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new BackendUnreachableError();
  }

  if (response.status === 204) return undefined as T;
  const data = await parseBody(response);
  if (response.ok) return data as T;

  // The dev proxy answers 5xx itself when the backend is down. A FastAPI error always has a detail.
  const hasDetail = typeof data === 'object' && data !== null && 'detail' in data;
  if (response.status >= 500 && !hasDetail) throw new BackendUnreachableError();

  const detail = hasDetail ? (data as { detail: unknown }).detail : undefined;
  if (isValidationList(detail)) {
    const fieldErrors: Record<string, string> = {};
    for (const item of detail) {
      const field = String(item.loc[item.loc.length - 1]);
      fieldErrors[field] ??= item.msg;
    }
    const first = detail[0]?.msg ?? 'Check the highlighted fields.';
    throw new ApiError(response.status, first, fieldErrors);
  }
  throw new ApiError(response.status, typeof detail === 'string' ? detail : 'Something went wrong. Try again.');
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
};
