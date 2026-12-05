import type { NextRequest } from "next/server";
import { isCategoryId, isItemKind } from "@/lib/categories";
import { matchesFor } from "@/lib/store";
import { parsePin } from "@/lib/validation";

/** Live match suggestions for a post that is still being written. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const read = (key: string) => (params.get(key) ?? "").slice(0, 300);
  const kind = params.get("kind");
  const category = params.get("category");
  const title = read("title");
  if (!isItemKind(kind) || title.trim().length < 3) return Response.json({ matches: [] });

  const happenedOn = /^\d{4}-\d{2}-\d{2}$/.test(read("happenedOn"))
    ? read("happenedOn")
    : new Date().toISOString().slice(0, 10);

  const pin = parsePin(params.get("lat") ?? "", params.get("lng") ?? "");
  const matches = matchesFor({
    id: "draft",
    kind,
    title,
    category: isCategoryId(category) ? category : "other",
    address: read("address"),
    spot: read("spot"),
    lat: pin && !("error" in pin) ? pin.lat : null,
    lng: pin && !("error" in pin) ? pin.lng : null,
    happenedOn,
    description: read("description"),
  }).slice(0, 3);

  return Response.json({
    matches: matches.map((m) => ({
      id: m.item.id,
      num: m.item.num,
      kind: m.item.kind,
      title: m.item.title,
      category: m.item.category,
      spot: m.item.spot,
      happenedOn: m.item.happenedOn,
      photo: m.item.photo,
      strength: m.strength,
      reasons: m.reasons,
    })),
  });
}
