/** PRD 4.7 — copied word for word into every writing and review prompt. */
export const LANGUAGE_RULES = `Write like an experienced Customer Success Manager talking to another professional, not like an AI writing a corporate LinkedIn post.

| Rule | Requirement |
| --- | --- |
| English | Simple, everyday English |
| Sentences | Short and conversational; aim under 15 words |
| Jargon | Avoid; if a CS term is needed (NRR, QBR), explain it in plain words or skip it |
| Tone | Experienced, confident, approachable |
| Authenticity | Sound like a real person; use his real stories and numbers only |
| Examples | Practical workplace situations |
| Formatting | One idea per line or short paragraph; white space between |
| Engagement | A natural question; never engagement bait ("comment YES", "agree?") |
| Originality | Never copy or closely paraphrase another creator |
| Positioning | Show senior-level expertise; never sound desperate |

Avoid: "Customer Success transformation requires a proactive, data-driven, cross-functional approach to maximising NRR through scalable lifecycle orchestration."

Write like: "Customer Success is not just about keeping customers happy. It is about helping customers get real value from the product. When customers see results, they stay longer, trust you more and grow with your business."`;

export const bannedList = (phrases: string[]) =>
  `Never use these words or phrases: ${phrases.map((p) => `"${p}"`).join(", ")}. No em dashes.`;
