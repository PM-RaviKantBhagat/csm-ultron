import type { z } from "zod";
import { chatJson as appChatJson, extractJson } from "@/lib/ai";

/**
 * Dedicated AI route for LinkedIn post generation only.
 * Set POST_GENERATOR_GEMINI_API_KEY to use Gemini. If it is absent or Gemini
 * is unavailable/rate-limited, this function falls back to the app's existing
 * AI provider. No other feature imports this module.
 */
export async function postChatJson<T>(
  schema: z.ZodType<T>,
  opts: {
    system: string;
    messages: { role: "user" | "assistant"; content: string }[];
    maxTokens?: number;
    temperature?: number;
  },
): Promise<T> {
  const key = process.env.POST_GENERATOR_GEMINI_API_KEY;
  if (!key) return appChatJson(schema, opts);

  const model = process.env.POST_GENERATOR_GEMINI_MODEL || "gemini-2.5-flash";
  try {
    let messages = opts.messages;
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: opts.system }] },
            contents: messages.map((message) => ({
              role: message.role === "assistant" ? "model" : "user",
              parts: [{ text: message.content }],
            })),
            generationConfig: {
              responseMimeType: "application/json",
              maxOutputTokens: opts.maxTokens ?? 1500,
              temperature: opts.temperature ?? 0.3,
            },
          }),
          signal: AbortSignal.timeout(60_000),
        },
      );

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 500);
        throw new Error(`Gemini request failed (${response.status}): ${detail}`);
      }

      const payload = await response.json();
      const text = (payload.candidates?.[0]?.content?.parts ?? [])
        .map((part: { text?: string }) => part.text ?? "")
        .join("");
      if (!text.trim()) throw new Error("Gemini returned an empty response.");

      try {
        return schema.parse(extractJson(text));
      } catch (error: any) {
        if (attempt === 1) throw new Error(`Gemini returned invalid JSON: ${error.message?.slice(0, 300)}`);
        messages = [
          ...messages,
          { role: "assistant", content: text },
          {
            role: "user",
            content: `Return a corrected response as one valid JSON object only. Validation error: ${error.message?.slice(0, 400)}`,
          },
        ];
      }
    }
    throw new Error("Gemini response could not be validated.");
  } catch (error) {
    // Keep post creation available if Gemini has a temporary outage, quota limit,
    // malformed response, or the configured model is unavailable.
    console.warn("linkedin-post-generator: Gemini unavailable; using existing AI provider.", error);
    return appChatJson(schema, opts);
  }
}
