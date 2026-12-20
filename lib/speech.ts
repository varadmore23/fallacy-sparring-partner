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

export function readWave(data?: string) {
  if (!data) throw new Error("No audio");
  const bytes = Buffer.from(data, "base64");
  if (
    bytes.length <= 44 ||
    bytes.length > 3000000 ||
    bytes.toString("ascii", 0, 4) !== "RIFF" ||
    bytes.toString("ascii", 8, 12) !== "WAVE"
  )
    throw new Error("Invalid speech");
  return new Uint8Array(bytes);
}

export async function speak(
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
  for (let attempt = 0; attempt < 2; attempt++) {
    reserve();
    try {
      const audio = await client.interactions.create(
        {
          model: process.env.GEMINI_VOICE_MODEL || "gemini-3.8-flash-tts",
          store: false,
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
      if (process.env.NODE_ENV === "development")
        console.info("Speech usage", audio.usage);
      return readWave(audio.output_audio?.data);
    } catch (error) {
      if ((error as { status?: number }).status !== 429)
        throw new DuelError(503, unavailable);
      if (attempt) break;
      await new Promise((resolve) => setTimeout(resolve, 900));
    }
  }
  throw new DuelError(429, nap);
}
