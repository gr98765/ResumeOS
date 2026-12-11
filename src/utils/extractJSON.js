// extractJSON.js: pull the first {...} block out of an LLM response and parse it.

export class JSONExtractError extends Error {
    constructor(message) {
        super(message);
        this.name = "JSONExtractError";
    }
}

export function extractJSON(raw) {
    if (typeof raw !== "string" || !raw.trim()) {
        throw new JSONExtractError("AI response was empty. Expected a JSON object.");
    }

    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start === -1 || end <= start) {
        throw new JSONExtractError("No JSON object found in AI response.");
    }

    try {
        return JSON.parse(raw.slice(start, end + 1));
    } catch (e) {
        throw new JSONExtractError(`AI response contained invalid JSON: ${e.message}`);
    }
}
