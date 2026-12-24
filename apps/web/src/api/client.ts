import type { ErrorCode } from "@pwr-bldr/shared";
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly serverMessage?: string,
    readonly fieldErrors?: Record<string, string[]>,
    /** See contracts/api.md of 008 and 009 research R6. */
    readonly code?: ErrorCode,
    /** Seconds, with status 429. */
    readonly retryAfter?: number,
  ) {
    super(serverMessage ?? `Request failed (${status})`);
  }
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  // Uploads send FormData: the browser sets its content type, and the API wants the header.
  const form = body instanceof FormData;
  const headers: Record<string, string> = form
    ? { "X-Requested-With": "pwr-bldr" }
    : { "Content-Type": "application/json" };
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: "include",
      headers: method === "GET" ? undefined : headers,
      body: form ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new ApiError(response.status, data?.message, data?.fieldErrors, data?.code, data?.retryAfter);
  }
  return data as T;
}
