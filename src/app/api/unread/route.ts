import { getViewer } from "@/lib/session";
import { unreadCount } from "@/lib/store";

export async function GET() {
  const viewer = await getViewer();
  return Response.json(
    { count: viewer ? unreadCount(viewer.id) : 0 },
    { headers: { "Cache-Control": "no-store" } },
  );
}
