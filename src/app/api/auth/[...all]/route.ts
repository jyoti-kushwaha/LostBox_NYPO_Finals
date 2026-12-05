import { toNextJsHandler } from "better-auth/next-js";
import { auth, prepareDatabase } from "@/lib/auth";

const handlers = toNextJsHandler(auth);

export async function GET(request: Request) {
  await prepareDatabase();
  return handlers.GET(request);
}

export async function POST(request: Request) {
  await prepareDatabase();
  return handlers.POST(request);
}
