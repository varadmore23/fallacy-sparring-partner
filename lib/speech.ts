import { GoogleGenAI } from "@google/genai";
import type { Setup } from "./contracts";
import { DuelError, nap } from "./llm";

const delivery = {
  "Gentle Coach":
    "Kind, encouraging and measured, with a gentle lift of curiosity.",
  "Playful Rival":
    "Brisk clear conversational delivery, with a mischievous smile.",
  "Ruthless Professor":
    "Crisp, precise and witty. Dry good humour, never scornful.",
};

export async function* speak(
  reply: string,
  tone: Setup["tone"],
  reserve: () => void,
) {
  const apiKey = process.env.GEMINI_API_KEY;
  const unavailable = "My voice is resting. You can still read my reply.";
  if (!apiKey) throw new DuelError(503, unavailable);
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: "v1beta",
      timeout: 22000,
      retryOptions: { attempts: 1 },
    },
  });
  const style =
    "Nib is a tiny, charming ink-blot debater. Bright, lilting, youthful, warm. " +
    delivery[tone] +
    " Brief thoughtful beat between sentences, then land the counterargument with crisp, confident emphasis.";
  let size = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    reserve();
    try {
      const audio = await client.interactions.create(
        {
          model: process.env.GEMINI_VOICE_MODEL || "gemini-3.8-flash-tts",
          store: false,
          stream: true,
          input: [
            {
              type: "user_input",
              content: [
                {
                  type: "text",
                  text: reply,
                  annotations: [{ type: "speech_metadata", style }],
                },
              ],
            },
          ],
          response_format: { type: "audio" },
          generation_config: { speech_config: [{ voice: "Leda" }] },
        },
        { maxRetries: 0, timeout: 22000 },
      );
      for await (const event of audio) {
        if (
          event.event_type === "step.delta" &&
          event.delta.type === "audio" &&
          event.delta.data
        ) {
          const chunk = Buffer.from(event.delta.data, "base64");
          size += chunk.length;
          if (size > 3000000 || chunk.length % 2)
            throw new Error("Invalid PCM");
          if (chunk.length) yield chunk;
        }
        if (
          event.event_type === "interaction.completed" &&
          process.env.NODE_ENV === "development"
        )
          console.info("Speech usage", event.interaction.usage);
        if (event.event_type === "error") throw new Error("Interrupted speech");
      }
      if (!size) throw new Error("Empty speech");
      return;
    } catch (error) {
      if (size || (error as { status?: number }).status !== 429)
        throw new DuelError(503, unavailable);
      if (attempt) break;
      await new Promise((resolve) => setTimeout(resolve, 900));
    }
  }
  throw new DuelError(429, nap);
}
