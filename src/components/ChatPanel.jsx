// ChatPanel.jsx — The AI chat interface
// Three modes: General Q&A, Bullet Rewrite, Mock Interview
// Maintains conversation history so Groq has context of past messages

import { useState, useRef, useEffect } from "react";
import { chat } from "../gemini.js";
import { capInput, MAX_INPUT_CHARS } from "../utils/chat.js";
import { color, space, text, ui, disabled, chat as chatStyles } from "../theme.js";

export default function ChatPanel({ resumeData }) {
    const [mode, setMode] = useState("general");
    const [messages, setMessages] = useState([]); // chat history
    const [input, setInput] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const bottomRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    // When mode changes, reset and show a starter message
    useEffect(() => {
        const starters = {
            general: `Hi! I've read ${resumeData.name}'s resume. Ask me anything — their experience, skills, what makes them stand out, or what they should improve.`,
            rewrite: `Paste any bullet point from the resume and I'll rewrite it to be more impactful, specific, and metrics-driven. Try: "${resumeData.experience?.[0]?.bullets?.[0] || "Led team to deliver project on time"}"`,
            interview: `I'm your interviewer today. I've reviewed your resume and I'm ready to begin.\n\nLet's start: Tell me about yourself and why you're interested in this role. I'll ask follow-up questions based on your actual experience at ${resumeData.experience?.[0]?.company || "your previous company"}.`,
        };

        setMessages([
            {
                role: "assistant",
                text: starters[mode],
            },
        ]);
    }, [mode, resumeData]);


    // Send the conversation (without earlier error bubbles) to Groq
    async function runChat(history) {
        setIsTyping(true);
        try {
            const apiHistory = history
                .filter((m) => !m.isError)
                .map((m) => ({
                    role: m.role === "assistant" ? "model" : "user",
                    parts: [{ text: m.text }],
                }));

            const response = await chat(resumeData, apiHistory, mode);

            setMessages((prev) => [
                ...prev,
                { role: "assistant", text: response },
            ]);
        } catch (err) {
            setMessages((prev) => [
                ...prev,
                { role: "assistant", text: `Error: ${err.message}`, isError: true },
            ]);
        } finally {
            setIsTyping(false);
        }
    }

    function sendMessage() {
        const trimmed = capInput(input).trim();
        if (!trimmed || isTyping) return;

        const newMessages = [...messages, { role: "user", text: trimmed }];
        setMessages(newMessages);
        setInput("");
        runChat(newMessages);
    }

    // Drop the failed reply and send the same conversation again
    function retryLast() {
        if (isTyping) return;
        const history = messages.filter((m) => !m.isError);
        setMessages(history);
        runChat(history);
    }

    function handleKeyDown(e) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    }

    const quickPrompts = {
        general: [
            "What are their strongest skills?",
            "What should they improve?",
            "Write a 30-second pitch for them",
            "What roles would suit them?",
        ],
        rewrite: [
            resumeData.experience?.[0]?.bullets?.[0] || "Led cross-functional team",
            "Responsible for developing features",
            "Worked on improving system performance",
        ],
        interview: [
            "Let me answer that",
            "Can you give me a hint?",
            "Ask me a technical question",
            "Give me feedback on my answers so far",
        ],
    };

    const modes = [
        { id: "general", label: "Ask" },
        { id: "rewrite", label: "Rewrite" },
        { id: "interview", label: "Interview" },
    ];

    return (
        <section style={styles.wrapper} aria-label="Resume chat">
            <div style={styles.header}>
                <h2 style={text.h2}>Resume chat</h2>
                <div style={styles.segmented} role="tablist" aria-label="Chat mode">
                    {modes.map((tab) => (
                        <button
                            key={tab.id}
                            role="tab"
                            aria-selected={mode === tab.id}
                            style={{ ...styles.segment, ...(mode === tab.id ? styles.segmentActive : {}) }}
                            onClick={() => setMode(tab.id)}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Messages */}
            <div style={styles.messages} aria-live="polite">
                {messages.length === 0 && (
                    <p style={text.small}>Ask a question about this resume to get started.</p>
                )}
                {messages.map((msg, i) => (
                    <div
                        key={i}
                        style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}
                    >
                        <div
                            style={{
                                ...styles.bubble,
                                ...(msg.role === "user" ? styles.bubbleUser : styles.bubbleAssistant),
                                ...(msg.isError ? styles.bubbleError : {}),
                            }}
                            role={msg.isError ? "alert" : undefined}
                        >
                            {/* Render newlines as actual line breaks */}
                            {msg.text.split("\n").map((line, j) => (
                                <span key={j}>
                                    {line}
                                    {j < msg.text.split("\n").length - 1 && <br />}
                                </span>
                            ))}
                            {msg.isError && i === messages.length - 1 && (
                                <div style={{ marginTop: space.sm }}>
                                    <button
                                        style={{ ...ui.buttonSecondary, ...disabled(isTyping) }}
                                        onClick={retryLast}
                                        disabled={isTyping}
                                    >
                                        Retry
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                ))}

                {isTyping && (
                    <div style={{ display: "flex" }} role="status">
                        <div style={{ ...styles.bubble, ...styles.bubbleAssistant, color: color.inkSubtle }}>
                            Thinking…
                        </div>
                    </div>
                )}

                <div ref={bottomRef} />
            </div>

            {/* Quick Prompts */}
            <div style={styles.quickPrompts}>
                {(quickPrompts[mode] || []).map((prompt, i) => (
                    <button
                        key={i}
                        style={styles.quickBtn}
                        onClick={() => {
                            setInput(capInput(prompt));
                        }}
                    >
                        {prompt.length > 40 ? prompt.slice(0, 40) + "…" : prompt}
                    </button>
                ))}
            </div>

            {/* Input */}
            <div style={styles.inputArea}>
                <textarea
                    aria-label="Message"
                    style={styles.textarea}
                    value={input}
                    onChange={(e) => setInput(capInput(e.target.value))}
                    maxLength={MAX_INPUT_CHARS}
                    onKeyDown={handleKeyDown}
                    placeholder={
                        mode === "rewrite"
                            ? "Paste a bullet point to rewrite…"
                            : mode === "interview"
                                ? "Type your answer…"
                                : "Ask anything about this resume…"
                    }
                    rows={2}
                    disabled={isTyping}
                />
                <div style={styles.inputFooter}>
                    <span style={styles.charCount}>{input.length}/{MAX_INPUT_CHARS}</span>
                    <button
                        style={{ ...ui.buttonPrimary, padding: `${space.sm}px ${space.lg}px`, fontSize: 14, ...disabled(isTyping || !input.trim()) }}
                        onClick={sendMessage}
                        disabled={isTyping || !input.trim()}
                    >
                        {isTyping ? "Sending…" : "Send"}
                    </button>
                </div>
            </div>
        </section>
    );
}

const styles = chatStyles;
