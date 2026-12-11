// errors.js: turn raw API failures into messages a user can act on.

export const RATE_LIMIT_MESSAGE =
    "Free-tier limit reached. Wait about 60 seconds and try again.";

export function isRateLimit(status, message = "") {
    return status === 429 || /rate.?limit/i.test(String(message));
}

export function friendlyErrorMessage(status, message) {
    if (isRateLimit(status, message)) return RATE_LIMIT_MESSAGE;
    return message || `Groq API error (status ${status ?? "unknown"})`;
}
