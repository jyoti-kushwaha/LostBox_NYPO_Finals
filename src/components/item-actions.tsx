"use client";

import { startTransition, useActionState, useState } from "react";
import { CheckCircle2, LoaderCircle, MessageCircle, PartyPopper } from "lucide-react";
import {
  contactPosterAction,
  markReturnedAction,
  type ContactState,
  type ReturnState,
} from "@/app/actions";

export function ContactForm({
  itemId,
  kind,
}: {
  itemId: string;
  kind: "lost" | "found";
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [state, formAction, pending] = useActionState<ContactState, FormData>(contactPosterAction, null);

  const cta = kind === "found" ? "This is mine" : "I found this";
  const prompt =
    kind === "found"
      ? "Tell the finder something only the owner would know, like a sticker, a scratch or what's inside."
      : "Say where you found it and where it is now, like “with the guard at Gate 2”.";

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn btn-accent h-13 w-full text-base">
        <MessageCircle className="size-5" aria-hidden />
        {cta}
      </button>
    );
  }

  return (
    <form
      className="animate-pop space-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData();
        data.set("itemId", itemId);
        data.set("message", message);
        startTransition(() => formAction(data));
      }}
    >
      <div>
        <label htmlFor="contact-message" className="font-semibold">
          {cta}
        </label>
        <p className="mt-1 text-sm text-ink-2">{prompt}</p>
        <textarea
          id="contact-message"
          autoFocus
          required
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="field mt-3 min-h-28 resize-y text-base leading-relaxed"
        />
      </div>
      {state?.error ? (
        <p role="alert" className="animate-pop rounded-xl bg-lost-soft px-4 py-3 text-sm font-medium text-lost-ink">
          {state.error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn btn-accent flex-1" disabled={pending || !message.trim()}>
          {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          {pending ? "Sending…" : "Send private message"}
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      <p className="text-xs text-muted">Only the person who posted this will see your message.</p>
    </form>
  );
}

export function MarkReturnedButton({ itemId, compact = false }: { itemId: string; compact?: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState<ReturnState, FormData>(markReturnedAction, null);

  if (state && "done" in state) {
    return (
      <p className="animate-pop flex items-center gap-2 font-semibold">
        <PartyPopper className="size-5 text-match-ink" aria-hidden />
        Marked as returned
      </p>
    );
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={`btn btn-ink ${compact ? "min-h-10 w-full px-3.5 text-sm sm:w-auto" : "h-13 w-full text-base"}`}
      >
        <CheckCircle2 className="size-5" aria-hidden />
        Mark as returned
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className={`animate-pop rounded-2xl border border-line bg-surface ${compact ? "p-3" : "p-4"}`}
    >
      <input type="hidden" name="itemId" value={itemId} />
      <p className="font-semibold">Is it back with its owner?</p>
      <p className="mt-1 text-sm text-ink-2">This takes it off the board. You can still read your messages.</p>
      {state && "error" in state ? (
        <p role="alert" className="mt-2 text-sm font-medium text-lost-ink">
          {state.error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" className="btn btn-ink min-h-10 flex-1 text-sm" disabled={pending}>
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : null}
          Yes, mark returned
        </button>
        <button type="button" className="btn btn-quiet min-h-10 text-sm" onClick={() => setConfirming(false)}>
          Not yet
        </button>
      </div>
    </form>
  );
}
