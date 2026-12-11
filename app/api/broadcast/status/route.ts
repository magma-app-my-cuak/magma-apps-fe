import { handleGetBroadcastStatus } from "@/lib/api/broadcastRouteHandlers";

export async function GET(request: Request) {
  return handleGetBroadcastStatus(request);
}
