// api/groq.js: Vercel serverless proxy for the recruiter chat and JD match.
// Uses a server-side key (GROQ_API_KEY, no VITE_ prefix) so recruiters need no key of their own.
// The model, key and upstream URL are fixed here and never taken from the client.
// Request bodies and the key are never logged, and upstream error bodies are never returned.
import {
    isPost,
    bodyBytes,
    bodyTooLarge,
    isValidKind,
    validateMessages,
    cleanMessages,
    clampMaxTokens,
    clampTemperature,
    clientIp,
    createRateLimiter,
    TOO_MANY_REQUESTS,
} from "./_guards.js";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "openai/gpt-oss-120b";
const UPSTREAM_TIMEOUT_MS = 45_000;

// Lives as long as this function instance stays warm
const allow = createRateLimiter();

export default async function handler(req, res) {
    if (!isPost(req.method)) {
        res.setHeader("Allow", "POST");
        return res.status(405).json({ error: "Method not allowed." });
    }

    let body = req.body;
    if (bodyTooLarge(bodyBytes(req.headers["content-length"], body))) {
        return res.status(413).json({ error: "Request is too large." });
    }
    if (typeof body === "string") {
        try { body = JSON.parse(body); } catch { return res.status(400).json({ error: "Invalid JSON." }); }
    }
    if (!body || typeof body !== "object") return res.status(400).json({ error: "Invalid request." });

    const { messages, temperature, kind, max_tokens } = body;
    if (!isValidKind(kind)) return res.status(400).json({ error: "Unknown request kind." });

    const messageError = validateMessages(messages);
    if (messageError) return res.status(400).json({ error: messageError });

    if (!allow(clientIp(req.headers, req.socket?.remoteAddress))) {
        return res.status(429).json({ error: TOO_MANY_REQUESTS });
    }

    const key = process.env.GROQ_API_KEY;
    if (!key) {
        console.error("api/groq: GROQ_API_KEY is not set");
        return res.status(500).json({ error: "The AI service is not configured." });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    try {
        const upstream = await fetch(GROQ_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
            body: JSON.stringify({
                model: MODEL,
                temperature: clampTemperature(temperature),
                max_tokens: clampMaxTokens(kind, max_tokens),
                messages: cleanMessages(messages),
            }),
            signal: controller.signal,
        });

        if (upstream.status === 429) {
            return res.status(429).json({ error: TOO_MANY_REQUESTS });
        }
        if (!upstream.ok) {
            console.error(`api/groq: upstream error ${upstream.status}`);
            return res.status(502).json({ error: "The AI service is unavailable. Please try again." });
        }

        const data = await upstream.json();
        return res.status(200).json({ content: data?.choices?.[0]?.message?.content || "" });
    } catch (err) {
        const timedOut = err?.name === "AbortError";
        console.error(`api/groq: ${timedOut ? "upstream timeout" : "request failed"}`);
        return res.status(timedOut ? 504 : 502).json({ error: "The AI service is unavailable. Please try again." });
    } finally {
        clearTimeout(timer);
    }
}
