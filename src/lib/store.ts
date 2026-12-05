import type { ItemKind } from "./categories";
import { db, newId, num, optNum, optStr, str, type Row } from "./db";
import { findMatches, matchesQuery, type Matchable, type MatchResult } from "./matching";
import type { ItemDraft } from "./validation";

export interface Item extends Matchable {
  num: number;
  lat: number | null;
  lng: number | null;
  photo: string | null;
  status: "active" | "returned";
  ownerId: string;
  ownerName: string;
  createdAt: number;
  returnedAt: number | null;
}

const ITEM_SELECT = `SELECT i.*, u.name AS owner_name
  FROM items i JOIN "user" u ON u.id = i.owner_id`;

function toItem(row: Row): Item {
  const kind = str(row, "kind");
  const status = str(row, "status");
  return {
    id: str(row, "id"),
    num: num(row, "num"),
    kind: kind === "found" ? "found" : "lost",
    title: str(row, "title"),
    category: str(row, "category"),
    address: str(row, "address"),
    spot: str(row, "spot"),
    lat: optNum(row, "lat"),
    lng: optNum(row, "lng"),
    happenedOn: str(row, "happened_on"),
    description: str(row, "description"),
    photo: optStr(row, "photo"),
    status: status === "returned" ? "returned" : "active",
    ownerId: str(row, "owner_id"),
    ownerName: str(row, "owner_name"),
    createdAt: num(row, "created_at"),
    returnedAt: optNum(row, "returned_at"),
  };
}

export interface ItemFilter {
  status?: "active" | "returned";
  kind?: ItemKind;
  category?: string;
  query?: string;
}

export function listItems(filter: ItemFilter = {}): Item[] {
  const where: string[] = ["i.status = ?"];
  const params: string[] = [filter.status ?? "active"];
  if (filter.kind) {
    where.push("i.kind = ?");
    params.push(filter.kind);
  }
  if (filter.category) {
    where.push("i.category = ?");
    params.push(filter.category);
  }
  const order = filter.status === "returned" ? "i.returned_at DESC" : "i.created_at DESC";
  const rows = db()
    .prepare(`${ITEM_SELECT} WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT 500`)
    .all(...params);
  const items = rows.map(toItem);
  const query = filter.query?.trim();
  return query ? items.filter((item) => matchesQuery(item, query)) : items;
}

export function getItem(id: string): Item | null {
  const row = db().prepare(`${ITEM_SELECT} WHERE i.id = ?`).get(id);
  return row ? toItem(row) : null;
}

export function itemsByOwner(userId: string): Item[] {
  return db()
    .prepare(`${ITEM_SELECT} WHERE i.owner_id = ? ORDER BY i.status ASC, i.created_at DESC`)
    .all(userId)
    .map(toItem);
}

export function createItem(ownerId: string, draft: ItemDraft, photo: string | null): Item {
  const id = newId();
  db()
    .prepare(
      `INSERT INTO items (id, kind, title, category, address, spot, lat, lng, happened_on, description, photo, owner_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id, draft.kind, draft.title, draft.category, draft.address, draft.spot, draft.lat, draft.lng,
      draft.happenedOn, draft.description, photo, ownerId, Date.now(),
    );
  const item = getItem(id);
  if (!item) throw new Error("Item was not saved");
  return item;
}

/** Addresses already used on the board, newest first, to suggest while posting. */
export function recentAddresses(limit = 12): string[] {
  return db()
    .prepare(
      `SELECT address FROM items WHERE address != '' GROUP BY address ORDER BY MAX(created_at) DESC LIMIT ?`,
    )
    .all(limit)
    .map((row) => str(row, "address"));
}

/** The address someone used last, since most people post from the same school or colony. */
export function lastAddressFor(userId: string): string | null {
  const row = db()
    .prepare("SELECT address FROM items WHERE owner_id = ? AND address != '' ORDER BY created_at DESC LIMIT 1")
    .get(userId);
  return row ? str(row, "address") : null;
}

/** Only the person who posted an item can mark it returned. */
export function markReturned(itemId: string, userId: string): boolean {
  const result = db()
    .prepare(
      "UPDATE items SET status = 'returned', returned_at = ? WHERE id = ? AND owner_id = ? AND status = 'active'",
    )
    .run(Date.now(), itemId, userId);
  return Number(result.changes) > 0;
}

export function matchesFor(item: Matchable): MatchResult<Item>[] {
  const opposite: ItemKind = item.kind === "lost" ? "found" : "lost";
  return findMatches(item, listItems({ kind: opposite }));
}

export function boardStats(): { lost: number; found: number; returnedThisWeek: number } {
  const weekAgo = Date.now() - 7 * 86_400_000;
  const row = db()
    .prepare(
      `SELECT
        SUM(CASE WHEN status = 'active' AND kind = 'lost' THEN 1 ELSE 0 END) AS lost,
        SUM(CASE WHEN status = 'active' AND kind = 'found' THEN 1 ELSE 0 END) AS found,
        SUM(CASE WHEN status = 'returned' AND returned_at >= ? THEN 1 ELSE 0 END) AS returned
       FROM items`,
    )
    .get(weekAgo);
  if (!row) return { lost: 0, found: 0, returnedThisWeek: 0 };
  return {
    lost: optNum(row, "lost") ?? 0,
    found: optNum(row, "found") ?? 0,
    returnedThisWeek: optNum(row, "returned") ?? 0,
  };
}

/* ---------- Conversations ---------- */

export interface Message {
  id: number;
  senderId: string;
  body: string;
  createdAt: number;
}

export interface Thread {
  id: string;
  item: Item;
  starterId: string;
  starterName: string;
}

export interface ThreadSummary {
  id: string;
  item: Item;
  otherName: string;
  lastBody: string | null;
  lastAt: number;
  lastMine: boolean;
  unread: number;
}

export function findThreadId(itemId: string, starterId: string): string | null {
  const row = db()
    .prepare("SELECT id FROM threads WHERE item_id = ? AND starter_id = ?")
    .get(itemId, starterId);
  return row ? str(row, "id") : null;
}

export function addMessage(threadId: string, senderId: string, body: string): void {
  const now = Date.now();
  const database = db();
  const result = database
    .prepare("INSERT INTO messages (thread_id, sender_id, body, created_at) VALUES (?, ?, ?, ?)")
    .run(threadId, senderId, body, now);
  database.prepare("UPDATE threads SET last_message_at = ? WHERE id = ?").run(now, threadId);
  markRead(threadId, senderId, Number(result.lastInsertRowid));
}

export function startThread(itemId: string, starterId: string, body: string): string {
  const existing = findThreadId(itemId, starterId);
  if (existing) {
    addMessage(existing, starterId, body);
    return existing;
  }
  const id = newId();
  const now = Date.now();
  db()
    .prepare(
      "INSERT INTO threads (id, item_id, starter_id, created_at, last_message_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(id, itemId, starterId, now, now);
  addMessage(id, starterId, body);
  return id;
}

/** Returns the thread only if the user is one of its two participants. */
export function getThreadForUser(threadId: string, userId: string): Thread | null {
  const row = db()
    .prepare(
      `SELECT t.id, t.item_id, t.starter_id, u.name AS starter_name
       FROM threads t JOIN "user" u ON u.id = t.starter_id WHERE t.id = ?`,
    )
    .get(threadId);
  if (!row) return null;
  const item = getItem(str(row, "item_id"));
  if (!item) return null;
  const starterId = str(row, "starter_id");
  if (userId !== starterId && userId !== item.ownerId) return null;
  return { id: str(row, "id"), item, starterId, starterName: str(row, "starter_name") };
}

export function listMessages(threadId: string): Message[] {
  return db()
    .prepare("SELECT id, sender_id, body, created_at FROM messages WHERE thread_id = ? ORDER BY id")
    .all(threadId)
    .map((row) => ({
      id: num(row, "id"),
      senderId: str(row, "sender_id"),
      body: str(row, "body"),
      createdAt: num(row, "created_at"),
    }));
}

export function markRead(threadId: string, userId: string, lastId?: number): void {
  const database = db();
  let upTo = lastId;
  if (upTo === undefined) {
    const row = database
      .prepare("SELECT COALESCE(MAX(id), 0) AS m FROM messages WHERE thread_id = ?")
      .get(threadId);
    upTo = row ? num(row, "m") : 0;
  }
  database
    .prepare(
      `INSERT INTO thread_reads (thread_id, user_id, last_read_id) VALUES (?, ?, ?)
       ON CONFLICT (thread_id, user_id) DO UPDATE SET last_read_id = MAX(last_read_id, excluded.last_read_id)`,
    )
    .run(threadId, userId, upTo);
}

const USER_THREADS = `
  SELECT t.id, t.item_id, t.starter_id, t.last_message_at,
    su.name AS starter_name,
    (SELECT body FROM messages m WHERE m.thread_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_body,
    (SELECT sender_id FROM messages m WHERE m.thread_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_sender,
    (SELECT COUNT(*) FROM messages m WHERE m.thread_id = t.id AND m.sender_id != :user
      AND m.id > COALESCE((SELECT last_read_id FROM thread_reads r WHERE r.thread_id = t.id AND r.user_id = :user), 0)) AS unread
  FROM threads t
  JOIN items i ON i.id = t.item_id
  JOIN "user" su ON su.id = t.starter_id
  WHERE t.starter_id = :user OR i.owner_id = :user
  ORDER BY t.last_message_at DESC`;

export function threadsForUser(userId: string): ThreadSummary[] {
  const rows = db().prepare(USER_THREADS).all({ user: userId });
  const summaries: ThreadSummary[] = [];
  for (const row of rows) {
    const item = getItem(str(row, "item_id"));
    if (!item) continue;
    const iStarted = str(row, "starter_id") === userId;
    summaries.push({
      id: str(row, "id"),
      item,
      otherName: iStarted ? item.ownerName : str(row, "starter_name"),
      lastBody: optStr(row, "last_body"),
      lastAt: num(row, "last_message_at"),
      lastMine: optStr(row, "last_sender") === userId,
      unread: num(row, "unread"),
    });
  }
  return summaries;
}

export function unreadCount(userId: string): number {
  return threadsForUser(userId).reduce((sum, t) => sum + t.unread, 0);
}

export function threadCountForItem(itemId: string): number {
  const row = db().prepare("SELECT COUNT(*) AS n FROM threads WHERE item_id = ?").get(itemId);
  return row ? num(row, "n") : 0;
}
