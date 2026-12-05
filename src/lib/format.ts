const DAY_MS = 86_400_000;

/** "Today", "Yesterday", "3 days ago" or "12 Nov" for a YYYY-MM-DD date. */
export function formatDay(iso: string, now = Date.now()): string {
  const today = new Date(now).toISOString().slice(0, 10);
  const days = Math.round((Date.parse(today) - Date.parse(iso)) / DAY_MS);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** "just now", "5 min ago", "3 h ago", "2 d ago". */
export function timeAgo(ms: number, now = Date.now()): string {
  const minutes = Math.floor((now - ms) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

export function tagNumber(num: number): string {
  return `No. ${String(num).padStart(3, "0")}`;
}

/** Server-side "today" with a day of slack so local dates ahead of UTC still validate. */
export function latestAllowedDate(now = Date.now()): string {
  return new Date(now + DAY_MS).toISOString().slice(0, 10);
}
