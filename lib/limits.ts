import { DuelError, nap } from "./llm";
export function createLimiter() {
  let day = "",
    total = 0;
  const ips = new Map<string, { start: number; count: number }>();
  return (ip: string, now = Date.now()) => {
    const utc = new Date(now).toISOString().slice(0, 10);
    if (day !== utc) {
      day = utc;
      total = 0;
      ips.clear();
    }
    const daily = Number(process.env.NIB_DAILY_BUDGET ?? 12);
    const limit = Number.isSafeInteger(daily) && daily >= 0 ? daily : 0;
    if (total >= limit) throw new DuelError(429, nap);
    let slot = ips.get(ip);
    if (!slot || now - slot.start >= 60000) {
      slot = { start: now, count: 0 };
      ips.set(ip, slot);
    }
    if (slot.count >= 4) throw new DuelError(429, nap);
    total++;
    slot.count++;
  };
}
