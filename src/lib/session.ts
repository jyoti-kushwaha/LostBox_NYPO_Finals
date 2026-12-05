import { headers } from "next/headers";
import { auth, prepareDatabase } from "./auth";

export interface Viewer {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

/** The signed-in person with a confirmed email, or null for visitors. */
export async function getViewer(): Promise<Viewer | null> {
  await prepareDatabase();
  const session = await auth.api.getSession({ headers: await headers() });
  // Sessions from before email confirmation was required don't count until the email is confirmed.
  if (!session || !session.user.emailVerified) return null;
  const { user } = session;
  return { id: user.id, name: user.name, email: user.email, image: user.image ?? null };
}
