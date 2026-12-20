import { handle } from "../../../lib/api";
export const runtime = "nodejs";
export const maxDuration = 60;
export function POST(request: Request) {
  return handle(request, "dispute");
}
