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

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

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

async function send(method: Method, path: string, body: unknown): Promise<Response> {
  try {
    return await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new BackendUnreachableError();
  }
}

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const response = await send(method, path, body);
  if (response.status === 204) return undefined as T;
  const data = await parseBody(response);
  if (response.ok) return data as T;
  throw errorFor(response.status, data);
}

function detailOf(data: unknown): unknown {
  return typeof data === 'object' && data !== null && 'detail' in data ? data.detail : undefined;
}

// The dev proxy answers 5xx itself when the backend is down. A FastAPI error always has a detail.
function errorFor(status: number, data: unknown): Error {
  const detail = detailOf(data);
  if (status >= 500 && detail === undefined) return new BackendUnreachableError();
  if (isValidationList(detail)) {
    return new ApiError(status, detail[0]?.msg ?? 'Check the highlighted fields.', fieldErrorsOf(detail));
  }
  return new ApiError(status, typeof detail === 'string' ? detail : 'Something went wrong. Try again.');
}

// The first message for each field. The field is the last part of the location FastAPI gives.
function fieldErrorsOf(details: ValidationDetail[]): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const item of details) {
    const field = String(item.loc[item.loc.length - 1]);
    fieldErrors[field] ??= item.msg;
  }
  return fieldErrors;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
};
