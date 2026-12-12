// _guards.js: pure request checks for the /api/groq proxy.
// Files starting with "_" in /api are not deployed as functions by Vercel.

export const MAX_BODY_BYTES = 30 * 1024;
export const MAX_MESSAGES = 24;
export const MAX_CONTENT_CHARS = 8000;
export const ALLOWED_ROLES = new Set(["system", "user", "assistant"]);
export const KIND_MAX_TOKENS = { recruiter_chat: 600, jd_match: 2500 };

export const RATE_LIMIT = 20;
export const RATE_WINDOW_MS = 10 * 60 * 1000;
export const TOO_MANY_REQUESTS = "Too many requests. Please wait a minute.";

export function isPost(method) {
    return String(method || "").toUpperCase() === "POST";
}

// Size of the request body in bytes, from the header if present, otherwise from the parsed body.
export function bodyBytes(contentLengthHeader, body) {
    const fromHeader = Number(contentLengthHeader);
    const fromBody = body === undefined || body === null
        ? 0
        : new TextEncoder().encode(typeof body === "string" ? body : JSON.stringify(body)).length;
    return Math.max(Number.isFinite(fromHeader) ? fromHeader : 0, fromBody);
}

export function bodyTooLarge(bytes) {
    return bytes > MAX_BODY_BYTES;
}

export function isValidKind(kind) {
    return Object.prototype.hasOwnProperty.call(KIND_MAX_TOKENS, kind);
}

// Returns null if the messages are acceptable, otherwise a short error string.
export function validateMessages(messages) {
    if (!Array.isArray(messages) || messages.length === 0) return "messages must be a non-empty array.";
    if (messages.length > MAX_MESSAGES) return `At most ${MAX_MESSAGES} messages are allowed.`;
    for (const m of messages) {
        if (!m || typeof m !== "object") return "Each message must be an object.";
        if (!ALLOWED_ROLES.has(m.role)) return "Message role must be system, user or assistant.";
        if (typeof m.content !== "string") return "Message content must be a string.";
        if (m.content.length > MAX_CONTENT_CHARS) return `Each message must be at most ${MAX_CONTENT_CHARS} characters.`;
    }
    return null;
}

// Only role and content are forwarded upstream.
export function cleanMessages(messages) {
    return messages.map((m) => ({ role: m.role, content: m.content }));
}

// Requested max_tokens is honoured only up to the limit for this kind.
export function clampMaxTokens(kind, requested) {
    const limit = KIND_MAX_TOKENS[kind] ?? KIND_MAX_TOKENS.recruiter_chat;
    const n = Math.floor(Number(requested));
    return Number.isFinite(n) && n > 0 ? Math.min(n, limit) : limit;
}

export function clampTemperature(t, fallback = 0.7) {
    const n = Number(t);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(1, Math.max(0, n));
}

// First address in x-forwarded-for, else x-real-ip, else the socket address.
export function clientIp(headers = {}, socketAddress = "") {
    const fwd = String(headers["x-forwarded-for"] || "").split(",")[0].trim();
    return fwd || String(headers["x-real-ip"] || "").trim() || socketAddress || "unknown";
}

// Best-effort fixed-window limiter. Memory is per server instance, so it is not a hard guarantee.
export function createRateLimiter({ limit = RATE_LIMIT, windowMs = RATE_WINDOW_MS, now = () => Date.now() } = {}) {
    const hits = new Map(); // ip -> { count, start }

    function sweep(t) {
        if (hits.size < 5000) return;
        for (const [ip, h] of hits) if (t - h.start >= windowMs) hits.delete(ip);
    }

    return function allow(ip) {
        const t = now();
        sweep(t);
        const h = hits.get(ip);
        if (!h || t - h.start >= windowMs) {
            hits.set(ip, { count: 1, start: t });
            return true;
        }
        if (h.count >= limit) return false;
        h.count += 1;
        return true;
    };
}
