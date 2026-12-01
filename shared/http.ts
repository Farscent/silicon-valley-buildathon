import { errorMessage } from "./errors.ts";
import type { Locale } from "./locale.ts";
export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
    public requestId?: string,
    public details?: unknown,
    locale: Locale = "id-ID",
  ) {
    super(errorMessage(code, locale));
    this.name = "ApiError";
  }
}
export type ApiEnvelope<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: {
        code: string;
        message: string;
        requestId?: string;
        details?: unknown;
      };
    };
/** Decode once; no empty-object or fabricated-data fallbacks. 204 is intentionally undefined. */
export async function decodeResponse<T>(
  response: Response,
  locale: Locale = "id-ID",
): Promise<T> {
  const requestId = response.headers.get("x-request-id") ?? undefined;
  if (response.status === 204) return undefined as T;
  const raw = await response.text();
  if (!raw.trim())
    throw new ApiError(
      "EMPTY_RESPONSE",
      response.status,
      requestId,
      undefined,
      locale,
    );
  if (
    !/^application\/(?:[\w.-]+\+)?json(?:;|$)/i.test(
      response.headers.get("content-type") ?? "",
    )
  )
    throw new ApiError(
      "INVALID_CONTENT_TYPE",
      response.status,
      requestId,
      undefined,
      locale,
    );
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new ApiError(
      "INVALID_JSON",
      response.status,
      requestId,
      undefined,
      locale,
    );
  }
  if (!value || typeof value !== "object" || !("success" in value))
    throw new ApiError(
      "INVALID_RESPONSE",
      response.status,
      requestId,
      undefined,
      locale,
    );
  const result = value as ApiEnvelope<T>;
  if (result.success === false) {
    if (!result.error || typeof result.error.code !== "string")
      throw new ApiError(
        "INVALID_RESPONSE",
        response.status,
        requestId,
        undefined,
        locale,
      );
    throw new ApiError(
      result.error.code,
      response.status,
      requestId,
      result.error.details,
      locale,
    );
  }
  if (!response.ok || result.success !== true || !("data" in result))
    throw new ApiError(
      "INVALID_RESPONSE",
      response.status,
      requestId,
      undefined,
      locale,
    );
  return result.data;
}
export async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  locale: Locale = "id-ID",
  fetcher: typeof fetch = fetch,
  timeoutMs = 25000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await decodeResponse<T>(
      await fetcher(url, { ...options, signal: controller.signal }),
      locale,
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      controller.signal.aborted ? "TIMEOUT" : "NETWORK_ERROR",
      0,
      undefined,
      undefined,
      locale,
    );
  } finally {
    clearTimeout(timer);
  }
}
