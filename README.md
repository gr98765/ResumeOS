# ◈ ResumeOS

> AI-powered resume intelligence platform - built by an AI Engineer, for job seekers and recruiters.

Upload a PDF resume and get an interactive skill graph, bullet-level scoring, AI chat with three modes, and a shareable recruiter link with JD matching, all in the browser.

 **Live Demo:** [Production_URL](https://resume-os-iota.vercel.app/)

---

## What Makes This Different

Every resume tool does the same thing: ATS score → keyword gap → download. They optimise for robots, not humans.

ResumeOS is built around two insights:
1. **Recruiters need to interact with resumes, not just read them** : shareable link where recruiters can chat with your resume directly, no login required
2. **Bullet quality matters more than keyword density** : 7-dimension scoring with STAR-method rewrites, not vague ATS percentages

---

## Features

Upload a PDF resume and get:

- **Skill Graph** — D3.js force-directed graph, skills clustered by co-occurrence across roles
- **Bullet Scoring** — every bullet scored across 7 dimensions with STAR-method rewrites
- **AI Chat** — career coach, bullet rewriter, mock interviewer ,all personalised to YOUR resume
- **Recruiter Link** — shareable URL where recruiters chat with your resume and run JD match analysis
- **Two interfaces** — candidate dashboard (private) and recruiter view (public, clean, no editing tools)
---

## How the AI Works

### Dual-mode chat (the key differentiator)
```
Candidate asks: "What are my weak points?"
→ Brutally honest: "7 of 12 bullets lack measurable metrics..."

Recruiter asks: "What are their weak points?"  
→ Professionally framed: "Strongest in RAG and LLM systems.
  Cloud deployment experience is still developing, though
  Docker and AWS usage in the LlamaIndex project shows
  practical exposure. Strong fit for a mid-level ML role."

Same truth. Different framing. No fabrication either way.
```

---

## Stack

`React` `Groq LLM` `Firebase Firestore` `D3.js` `pdf.js` `Vercel` — **total cost: $0**

User-pays API model, users bring their own free Groq key. No server, no billing, unlimited scale.

---

## Quick start

```bash
git clone https://github.com/gr98765/ResumeOS.git
cd ResumeOS && npm install
cp .env.example .env  # add Groq + Firebase keys
npm run dev
```

Run locally with `vercel dev` so /api works (`npm run dev` serves the app, but the recruiter chat and JD match need the `/api/groq` function). Set `GROQ_API_KEY` in `.env` or in your Vercel project settings; it is server-side only and has no `VITE_` prefix.

Run tests: `npm test`

---

## Limitations

- **Free-tier rate limits**: Groq's free tier caps requests per minute. If you hit the limit, wait about 60 seconds and retry.
- **AI-estimated scores**: the Resume Quality Score and JD match are AI-assisted estimates, not real ATS results or hiring guarantees.
- **Shared demo key**: Candidate tools use your own free Groq key. The recruiter chat and JD match use a shared demo key with rate limits.
- **Text-based PDFs only**: scanned or image-only PDFs can't be read. PDFs must be under 5 MB.

---

## How it works

```
PDF → pdf.js (client-side) → Groq LLM → structured JSON
                                        → Firebase Firestore → /r/:shareId
                                        → D3.js skill graph
                                        → AI chat with resume as context
```

*MS Machine Learning, University of Arizona · AI Engineer* · June 2026*






