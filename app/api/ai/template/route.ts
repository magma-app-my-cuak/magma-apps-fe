import { handlePostAiTemplate } from "@/lib/ai/aiRouteHandlers";

export async function POST(request: Request) {
  return handlePostAiTemplate(request);
}
