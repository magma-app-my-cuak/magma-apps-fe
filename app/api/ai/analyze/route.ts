import { handlePostAiAnalyze } from "@/lib/ai/aiRouteHandlers";

export async function POST(request: Request) {
  return handlePostAiAnalyze(request);
}
