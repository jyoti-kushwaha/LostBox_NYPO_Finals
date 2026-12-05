"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { latestAllowedDate } from "@/lib/format";
import { savePhoto } from "@/lib/photos";
import { allow } from "@/lib/rate-limit";
import { getViewer } from "@/lib/session";
import {
  addMessage,
  createItem,
  getItem,
  getThreadForUser,
  markReturned,
  startThread,
} from "@/lib/store";
import { itemInputFrom, validateItemDraft, validateMessage, type FieldErrors } from "@/lib/validation";

const SIGNED_OUT = "Your session has ended. Log in again to continue.";

export type PostItemState = { errors: FieldErrors } | null;

export async function postItemAction(
  _prev: PostItemState,
  formData: FormData,
): Promise<PostItemState> {
  const viewer = await getViewer();
  if (!viewer) return { errors: { form: SIGNED_OUT } };
  if (!allow(`post:${viewer.id}`, 10, 60 * 60_000)) {
    return { errors: { form: "You've posted a lot in the last hour. Try again a little later." } };
  }

  const result = validateItemDraft(itemInputFrom(formData), latestAllowedDate());
  if (!result.ok) return { errors: result.errors };

  let photo: string | null = null;
  const file = formData.get("photo");
  if (file instanceof File && file.size > 0) {
    const saved = await savePhoto(file);
    if ("error" in saved) return { errors: { photo: saved.error } };
    photo = saved.name;
  }

  const item = createItem(viewer.id, result.value, photo);
  revalidatePath("/");
  redirect(`/items/${item.id}?posted=1`);
}

export type ContactState = { error: string } | null;

export async function contactPosterAction(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const viewer = await getViewer();
  if (!viewer) return { error: SIGNED_OUT };
  const item = getItem(String(formData.get("itemId") ?? ""));
  if (!item) return { error: "This post no longer exists." };
  if (item.status !== "active") return { error: "This item has already been returned." };
  if (item.ownerId === viewer.id) return { error: "This is your own post." };

  const body = validateMessage(formData.get("message"));
  if (typeof body !== "string") return { error: body.error };
  if (!allow(`msg:${viewer.id}`, 30, 10 * 60_000)) {
    return { error: "You're sending messages very fast. Wait a few minutes and try again." };
  }

  const threadId = startThread(item.id, viewer.id, body);
  redirect(`/inbox/${threadId}`);
}

export type MessageState = { error: string } | { sentAt: number } | null;

export async function sendMessageAction(
  _prev: MessageState,
  formData: FormData,
): Promise<MessageState> {
  const viewer = await getViewer();
  if (!viewer) return { error: SIGNED_OUT };
  const thread = getThreadForUser(String(formData.get("threadId") ?? ""), viewer.id);
  if (!thread) return { error: "You can't post in this conversation." };
  const body = validateMessage(formData.get("message"));
  if (typeof body !== "string") return { error: body.error };
  if (!allow(`msg:${viewer.id}`, 30, 10 * 60_000)) {
    return { error: "You're sending messages very fast. Wait a few minutes and try again." };
  }
  addMessage(thread.id, viewer.id, body);
  revalidatePath(`/inbox/${thread.id}`);
  return { sentAt: Date.now() };
}

export type ReturnState = { error: string } | { done: true } | null;

export async function markReturnedAction(
  _prev: ReturnState,
  formData: FormData,
): Promise<ReturnState> {
  const viewer = await getViewer();
  if (!viewer) return { error: SIGNED_OUT };
  const itemId = String(formData.get("itemId") ?? "");
  if (!markReturned(itemId, viewer.id)) {
    return { error: "Only the person who posted this can mark it returned." };
  }
  revalidatePath("/");
  revalidatePath(`/items/${itemId}`);
  revalidatePath("/inbox", "layout");
  return { done: true };
}
