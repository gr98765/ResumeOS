// chat.js: limits applied to chat history and user input.

export const MAX_HISTORY_MESSAGES = 10;
export const MAX_INPUT_CHARS = 1000;

// Keep only the most recent messages sent to the model.
export function trimHistory(history = [], max = MAX_HISTORY_MESSAGES) {
    return history.slice(-max);
}

// Cut user input to the maximum length.
export function capInput(text = "", max = MAX_INPUT_CHARS) {
    return String(text ?? "").slice(0, max);
}
