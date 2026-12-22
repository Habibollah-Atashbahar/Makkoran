/** Errors that are safe to show to the client. Everything else becomes a generic 500. */
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export const bad = (m: string) => new AppError(400, "bad_request", m);
export const unauthorized = () => new AppError(401, "unauthorized", "unauthorized");
export const forbidden = () => new AppError(403, "forbidden", "forbidden");
export const notFound = () => new AppError(404, "not_found", "not_found");
export const conflict = (m: string) => new AppError(409, "conflict", m);
export const tooMany = () => new AppError(429, "too_many_requests", "too_many_requests");
export const unavailable = (m: string) => new AppError(503, "unavailable", m);

/** Maps well-known Postgres errors to client errors (never leaks SQL details). */
export function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e;
  const pg = (e as { code?: string })?.code;
  switch (pg) {
    case "23505":
      return conflict("duplicate_value");
    case "23503":
    case "23001":
      return bad("invalid_reference");
    case "23514":
    case "23502":
      return bad("invalid_value");
    case "22001":
      return bad("value_too_long");
    case "22P02":
    case "22003":
    case "22007":
    case "22008":
    case "22021":
    case "42804":
      return bad("invalid_payload");
  }
  console.error("[api] internal error", e);
  return new AppError(500, "internal", "internal_error");
}
