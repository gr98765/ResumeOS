// ChatPanel.jsx — The AI chat interface
// Three modes: General Q&A, Bullet Rewrite, Mock Interview
// Maintains conversation history so Groq has context of past messages

import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { chat, TARGET_ROLE_MAX_CHARS } from "../groq.js";
import { capInput, MAX_INPUT_CHARS } from "../utils/chat.js";
import { color, font, space, text, ui, disabled, chat as chatStyles } from "../theme.js";
import { useIsNarrow } from "../useMediaQuery.js";
import SuggestionChips from "./SuggestionChips.jsx";

// Input grows from 2 to 5 rows (15px text x 1.6 line height = 24px per row)
const LINE_PX = 24;
const INPUT_PAD_Y = 10 + 24; // top padding + bottom padding that leaves room for the counter
const INPUT_MIN_PX = LINE_PX * 2 + INPUT_PAD_Y + 2;
const INPUT_MAX_PX = LINE_PX * 5 + INPUT_PAD_Y + 2;

export default function ChatPanel({ resumeData }) {
    const [mode, setMode] = useState("general");
    const [messages, setMessages] = useState([]); // chat history
    const [input, setInput] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const [targetRole, setTargetRole] = useState(""); // optional job title or JD, component state only
    const [editingRole, setEditingRole] = useState(false);
    const [roleDraft, setRoleDraft] = useState("");
    const [copiedIndex, setCopiedIndex] = useState(null);
    const messagesRef = useRef(null);
    const inputRef = useRef(null);
    const isNarrow = useIsNarrow();

    // Keep the newest message in view (scrolls the list only, not the page)
    useEffect(() => {
        const el = messagesRef.current;
        if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }, [messages, isTyping]);

    // Grow the input with its content, between 2 and 5 rows
    useLayoutEffect(() => {
        const el = inputRef.current;
        if (!el) return;
        el.style.height = "auto";
        const next = Math.min(Math.max(el.scrollHeight, INPUT_MIN_PX), INPUT_MAX_PX);
        el.style.height = `${next}px`;
        el.style.overflowY = el.scrollHeight > INPUT_MAX_PX ? "auto" : "hidden";
    }, [input]);

    // When mode changes, reset and show a starter message
    useEffect(() => {
        const starters = {
            general: "I've read your resume. Ask me what to improve, how it reads to recruiters, or how it fits a role.",
            rewrite: "Paste a bullet to rewrite.",
            interview: "Let's start: tell me about yourself.",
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

            const response = await chat(resumeData, apiHistory, mode, targetRole);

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
            "What are my weakest bullets?",
            "What would a recruiter question about my resume?",
            "Which skills do I list without any bullet to back them up?",
            "Write my 30-second pitch.",
        ],
        // Your own bullets, ready to paste into a rewrite
        rewrite: (() => {
            const mine = (resumeData.experience || [])
                .map((e) => e.bullets?.[0])
                .filter(Boolean)
                .slice(0, 3);
            return mine.length ? mine : ["Led team to deliver project on time"];
        })(),
        interview: [
            "Let me answer that.",
            "Can you give me a hint?",
            "Ask me a technical question.",
            "How am I doing so far?",
        ],
    };

    const modes = [
        { id: "general", label: "Ask" },
        { id: "rewrite", label: "Rewrite" },
        { id: "interview", label: "Interview" },
    ];

    const hasUserMessage = messages.some((m) => m.role === "user");
    const roleSummary = targetRole
        ? (targetRole.length > 40 ? `${targetRole.slice(0, 40)}...` : targetRole)
        : "None";

    function openRoleEditor() {
        setRoleDraft(targetRole);
        setEditingRole(true);
    }

    function saveRole() {
        setTargetRole(capInput(roleDraft, TARGET_ROLE_MAX_CHARS).trim());
        setEditingRole(false);
    }

    function clearRole() {
        setRoleDraft("");
        setTargetRole("");
        setEditingRole(false);
    }

    function copyMessage(i, textToCopy) {
        navigator.clipboard.writeText(textToCopy).catch(() => { });
        setCopiedIndex(i);
        setTimeout(() => setCopiedIndex((c) => (c === i ? null : c)), 2000);
    }

    const panelSize = isNarrow
        ? { height: "70vh" }
        : { height: "calc(100vh - 140px)", position: "sticky", top: space.xl };

    return (
        <section style={{ ...styles.wrapper, ...local.panel, ...panelSize }} aria-label="Resume chat">
            <div style={{ ...styles.header, flexShrink: 0 }}>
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

            {/* Optional target role, used by all three modes */}
            <div style={local.roleRow}>
                {!editingRole ? (
                    <div style={local.roleSummary}>
                        <span style={local.roleText} title={targetRole || undefined}>
                            <span style={{ color: color.inkMuted }}>Target role:</span> {roleSummary}
                        </span>
                        <button style={ui.buttonText} onClick={openRoleEditor} aria-expanded={false}>
                            Edit
                        </button>
                    </div>
                ) : (
                    <div style={ui.stack(space.sm)}>
                        <label htmlFor="target-role" style={text.label}>Target role</label>
                        <textarea
                            id="target-role"
                            autoFocus
                            style={{ ...styles.textarea, fontSize: 14 }}
                            value={roleDraft}
                            onChange={(e) => setRoleDraft(capInput(e.target.value, TARGET_ROLE_MAX_CHARS))}
                            maxLength={TARGET_ROLE_MAX_CHARS}
                            placeholder="Paste a job description or type a job title"
                            rows={3}
                        />
                        <div style={local.roleActions}>
                            <span style={styles.charCount}>{roleDraft.length}/{TARGET_ROLE_MAX_CHARS}</span>
                            <div style={{ display: "flex", gap: space.sm }}>
                                <button style={ui.buttonSecondary} onClick={clearRole}>Clear</button>
                                <button style={{ ...ui.buttonPrimary, padding: `${space.sm}px ${space.lg}px`, fontSize: 14 }} onClick={saveRole}>Save</button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Messages */}
            <div ref={messagesRef} style={{ ...styles.messages, minHeight: 0 }} aria-live="polite">
                {messages.length === 0 && (
                    <p style={text.small}>Ask a question about this resume to get started.</p>
                )}
                {messages.map((msg, i) => {
                    const isAssistant = msg.role === "assistant";
                    const canCopy = mode === "rewrite" && isAssistant && !msg.isError && i > 0;
                    return (
                        <div
                            key={i}
                            style={{ display: "flex", flexDirection: "column", alignItems: msg.role === "user" ? "flex-end" : "flex-start" }}
                        >
                            <div
                                style={{
                                    ...styles.bubble,
                                    ...local.bubble,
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
                            {canCopy && (
                                <button style={local.copyBtn} onClick={() => copyMessage(i, msg.text)}>
                                    {copiedIndex === i ? "Copied" : "Copy"}
                                </button>
                            )}
                        </div>
                    );
                })}

                {isTyping && (
                    <div style={{ display: "flex" }} role="status">
                        <div style={{ ...styles.bubble, ...local.bubble, ...styles.bubbleAssistant, color: color.inkSubtle }}>
                            Thinking…
                        </div>
                    </div>
                )}
            </div>

            {/* Suggestions: shared with the recruiter chat */}
            <SuggestionChips
                suggestions={quickPrompts[mode] || []}
                hasMessages={hasUserMessage}
                onPick={(prompt) => {
                    setInput(capInput(prompt));
                    inputRef.current?.focus();
                }}
            />

            {/* Input */}
            <div style={local.inputRow}>
                <div style={local.inputBox}>
                    <textarea
                        ref={inputRef}
                        aria-label="Message"
                        style={local.textarea}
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
                    <span style={local.counter} aria-hidden="true">{input.length}/{MAX_INPUT_CHARS}</span>
                </div>
                <button
                    style={{ ...ui.buttonPrimary, ...local.sendBtn, ...disabled(isTyping || !input.trim()) }}
                    onClick={sendMessage}
                    disabled={isTyping || !input.trim()}
                >
                    {isTyping ? "Sending…" : "Send"}
                </button>
            </div>
        </section>
    );
}

// Candidate-panel overrides (the shared chat styles also serve the recruiter view)
const local = {
    panel: { minHeight: 420 },
    roleRow: {
        flexShrink: 0, padding: `${space.sm + 2}px ${space.lg}px`,
        borderBottom: `1px solid ${color.border}`,
    },
    roleSummary: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.md, minWidth: 0 },
    roleText: { fontSize: 14, color: color.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 },
    roleActions: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.sm, flexWrap: "wrap" },
    bubble: { maxWidth: "92%", fontSize: 15, lineHeight: 1.6 },
    copyBtn: {
        background: "none", border: "none", padding: `${space.xs}px 2px 0`, cursor: "pointer",
        fontFamily: font.body, fontSize: 13, color: color.inkMuted,
    },
    inputRow: {
        flexShrink: 0, display: "flex", alignItems: "flex-end", gap: space.sm,
        padding: `${space.sm}px ${space.lg}px ${space.lg}px`,
    },
    inputBox: { position: "relative", flex: 1, minWidth: 0 },
    textarea: {
        ...ui.input, display: "block", resize: "none",
        fontSize: 15, lineHeight: `${LINE_PX}px`,
        padding: `10px ${space.md}px 24px`,
        height: INPUT_MIN_PX, overflowY: "hidden",
    },
    counter: {
        position: "absolute", right: space.md, bottom: 6, pointerEvents: "none",
        fontFamily: font.mono, fontSize: 11, color: color.inkMuted,
    },
    // One single-line control tall, aligned with the bottom of the input
    sendBtn: { height: 42, padding: `0 ${space.lg}px`, fontSize: 14, flexShrink: 0 },
};

const styles = chatStyles;
