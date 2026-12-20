import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { setTimeout as wait } from "node:timers/promises";
import { writeFileSync } from "node:fs";
import { system } from "../lib/llm";
import { flag, validateTurn } from "../lib/contracts";
import { cases, score, type Row } from "./score";
import { createLimiter } from "../lib/limits";
const schema = z.object({
  items: z.array(z.object({ id: z.int(), flags: z.array(flag).max(2) })),
});
async function main() {
  const model = process.env.GEMINI_MODEL,
    apiKey = process.env.GEMINI_API_KEY;
  if (!model || !apiKey) throw Error("Missing Gemini configuration");
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: { retryOptions: { attempts: 1 }, timeout: 45000 },
  });
  const rows: Row[] = [];
  const reserve = createLimiter();
  const order = cases.map((_, i) => cases[(i * 17) % cases.length]);
  let attempts = 0;
  for (let i = 0; i < order.length; i += 10) {
    const batch = order
      .slice(i, i + 10)
      .map(({ id, message }) => ({ id, message }));
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempts) await wait(18000);
      try {
        reserve("eval");
        attempts++;
        const res = await client.models.generateContent({
          model,
          contents: JSON.stringify(batch),
          config: {
            systemInstruction:
              system +
              "\nDetection-only batch. Independently classify each unrelated message. Return one item per supplied id, flags only. No debate reply. Use empty flags for no fallacy.",
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(schema),
            maxOutputTokens: 4000,
          },
        });
        const { items } = schema.parse(JSON.parse(res.text ?? ""));
        if (items.length !== batch.length) throw Error("partial");
        const result = batch.map(({ id, message }) => {
          const item = items.find((x) => x.id === id);
          if (!item) throw Error("missing id");
          const result = validateTurn(
            {
              reply: "Evaluation",
              flags: item.flags,
              summary: "",
              mood: "idle",
            },
            message,
          );
          return { id, predicted: result.flags.map((f) => f.id) };
        });
        rows.push(...result);
        break;
      } catch (e) {
        const status = (e as { status?: number }).status;
        console.warn(
          "batch",
          i,
          "attempt",
          attempt + 1,
          status ?? "invalid response",
        );
        if ((status && status !== 429) || (attempt && status === 429))
          return report();
      }
    }
    report();
  }
  function report() {
    const metrics = score(rows);
    console.log(metrics);
    writeFileSync(
      "evals/results.json",
      JSON.stringify({ model, attempts, metrics, rows }, null, 2) + "\n",
    );
    process.exitCode = rows.length === cases.length ? 0 : 1;
  }
}
main().catch(() => {
  console.error("Check Gemini configuration and evaluation files");
  process.exitCode = 1;
});
