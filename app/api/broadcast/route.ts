import {
  handleGetBroadcast,
  handlePostBroadcast,
} from "@/lib/api/broadcastRouteHandlers";

export async function GET() {
  return handleGetBroadcast();
}

export async function POST(request: Request) {
  return handlePostBroadcast(request);
}
