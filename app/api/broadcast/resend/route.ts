import { handlePostBroadcastResend } from "@/lib/api/broadcastRouteHandlers";

export async function POST(request: Request) {
  return handlePostBroadcastResend(request);
}
