"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LoaderCircle, SendHorizontal } from "lucide-react";
import { sendMessageAction, type MessageState } from "@/app/actions";
import type { Message } from "@/lib/store";

/** Re-fetches the conversation every few seconds while the tab is visible. */
export function LiveRefresh({ intervalMs = 4000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [router, intervalMs]);
  return null;
}

function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

const subscribeNever = () => () => {};

/**
 * Message times use the reader's own clock and locale, which the server doesn't know.
 * Render them only in the browser so the server HTML never disagrees with hydration.
 */
function useInBrowser(): boolean {
  return useSyncExternalStore(subscribeNever, () => true, () => false);
}

export function ChatLog({
  messages,
  viewerId,
  otherName,
}: {
  messages: Message[];
  viewerId: string;
  otherName: string;
}) {
  const inBrowser = useInBrowser();
  const end = useRef<HTMLDivElement>(null);
  const seen = useRef(messages.length);
  const lastId = messages.at(-1)?.id;

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: seen.current === messages.length ? "auto" : "smooth", block: "end" });
    seen.current = messages.length;
  }, [lastId, messages.length]);

  return (
    <ol className="mt-6 flex flex-1 flex-col gap-2" aria-label="Messages" aria-live="polite">
      {messages.map((message, index) => {
        const mine = message.senderId === viewerId;
        const prev = messages[index - 1];
        const grouped = prev?.senderId === message.senderId && message.createdAt - prev.createdAt < 5 * 60_000;
        return (
          <li
            key={message.id}
            className={`animate-pop flex flex-col ${mine ? "items-end" : "items-start"} ${grouped ? "" : "mt-3"}`}
          >
            {!grouped ? (
              <span className="mb-1 px-1 text-xs text-muted">
                {mine ? "You" : otherName}
                {inBrowser ? `, ${clock(message.createdAt)}` : null}
              </span>
            ) : null}
            <p
              className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-4 py-2.5 leading-relaxed sm:max-w-[70%] ${
                mine ? "rounded-br-md bg-ink text-bg" : "rounded-bl-md border border-line bg-surface text-ink"
              }`}
            >
              {message.body}
            </p>
          </li>
        );
      })}
      <div ref={end} />
    </ol>
  );
}

export function ChatComposer({ threadId }: { threadId: string }) {
  const [body, setBody] = useState("");
  const [state, formAction, pending] = useActionState<MessageState, FormData>(sendMessageAction, null);
  const lastSent = useRef<number | null>(null);

  useEffect(() => {
    if (state && "sentAt" in state && state.sentAt !== lastSent.current) {
      lastSent.current = state.sentAt;
      setBody("");
    }
  }, [state]);

  const send = () => {
    if (!body.trim() || pending) return;
    const data = new FormData();
    data.set("threadId", threadId);
    data.set("message", body);
    startTransition(() => formAction(data));
  };

  return (
    <form
      className="sticky bottom-20 mt-6 md:bottom-4"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      {state && "error" in state ? (
        <p role="alert" className="mb-2 rounded-xl bg-lost-soft px-4 py-2 text-sm font-medium text-lost-ink">
          {state.error}
        </p>
      ) : null}
      <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface p-2 shadow-[0_12px_30px_-18px_hsl(var(--shadow-color)/0.5)]">
        <label htmlFor="chat-input" className="sr-only">
          Message
        </label>
        <textarea
          id="chat-input"
          rows={1}
          value={body}
          maxLength={1000}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Write a message"
          className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          className="btn btn-ink size-11 min-h-11 shrink-0 rounded-xl p-0"
          disabled={pending || !body.trim()}
          aria-label="Send message"
        >
          {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <SendHorizontal className="size-5" aria-hidden />}
        </button>
      </div>
    </form>
  );
}
