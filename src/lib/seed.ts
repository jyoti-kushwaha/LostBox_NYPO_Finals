import { db, newId, num } from "./db";

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

const DEMO_ITEMS: ReadonlyArray<{
  kind: "lost" | "found";
  title: string;
  category: string;
  spot: string;
  address: string;
  pin?: { lat: number; lng: number };
  daysAgo: number;
  description: string;
  by: string;
  returned?: boolean;
}> = [
  { kind: "found", title: "Blue steel water bottle", category: "bottles", spot: "Library reading room", address: "Greenwood School, Sector 21, New Delhi", pin: { lat: 28.53552, lng: 77.24103 }, daysAgo: 1, description: "Milton bottle with a cricket sticker and a small dent near the cap. Handed in at the school office.", by: "Ms. Rao" },
  { kind: "lost", title: "Blue Milton water bottle", category: "bottles", spot: "Library, 2nd floor", address: "Greenwood School, Sector 21, New Delhi", pin: { lat: 28.53571, lng: 77.24121 }, daysAgo: 2, description: "Steel bottle with a cricket sticker. Probably left it on the table by the window.", by: "Kabir M." },
  { kind: "lost", title: "School ID card on a red lanyard", category: "id-cards", spot: "Bus stop near Gate 2", address: "Greenwood School, Sector 21, New Delhi", daysAgo: 1, description: "Class 8 card. The lanyard has a small cat keychain on it.", by: "Ananya S." },
  { kind: "found", title: "ID card with red lanyard", category: "id-cards", spot: "Gate 2", address: "Greenwood School, Sector 21, New Delhi", daysAgo: 0, description: "Class 8 ID card with a cat keychain. Kept with the guard at Gate 2.", by: "Gate 2 security" },
  { kind: "lost", title: "Casio fx-991EX calculator", category: "electronics", spot: "Physics lab", address: "Greenwood School, Sector 21, New Delhi", daysAgo: 3, description: "Black scientific calculator, initials scratched on the back cover.", by: "Dev P." },
  { kind: "found", title: "House keys on a yellow keyring", category: "keys", spot: "Block C park bench", address: "Lakeview Colony, Sector 9, New Delhi", daysAgo: 2, description: "Three keys on a yellow rubber duck keyring.", by: "Meera K." },
  { kind: "lost", title: "Gray school hoodie", category: "clothing", spot: "Basketball court", address: "Greenwood School, Sector 21, New Delhi", daysAgo: 4, description: "Size M, house logo on the back, sleeves a bit frayed.", by: "Arjun T." },
  { kind: "found", title: "Black earbuds in a case", category: "electronics", spot: "Canteen", address: "Greenwood School, Sector 21, New Delhi", daysAgo: 1, description: "Wireless earbuds in a black charging case, left on table 6.", by: "Canteen counter" },
  { kind: "lost", title: "Spectacles in a brown case", category: "accessories", spot: "Auditorium", address: "Greenwood School, Sector 21, New Delhi", daysAgo: 5, description: "Thin black frame. The case has a zip.", by: "Mr. Iyer" },
  { kind: "found", title: "Blue geometry box", category: "stationery", spot: "Room 204", address: "Greenwood School, Sector 21, New Delhi", daysAgo: 2, description: "Camlin geometry box, compass missing.", by: "Riya B." },
  { kind: "lost", title: "Red football", category: "sports", spot: "Colony park", address: "Lakeview Colony, Sector 9, New Delhi", daysAgo: 3, description: "Size 5, slightly deflated, name written in marker.", by: "Sameer A." },
  { kind: "found", title: "Silver wristwatch", category: "accessories", spot: "Pool changing room", address: "Greenwood School, Sector 21, New Delhi", daysAgo: 2, description: "Analog watch with a metal strap.", by: "Coach Pinto" },
  { kind: "lost", title: "Maths notebook", category: "stationery", spot: "School bus 14", address: "Greenwood School, Sector 21, New Delhi", daysAgo: 6, description: "Green cover, chapter 4 homework inside.", by: "Isha V.", returned: true },
];

/**
 * Fills an empty board with demo posts. Demo posters are accounts without a password
 * or Google link, so nobody can sign in as them.
 */
export async function seedIfEmpty(createUser: (name: string, email: string) => Promise<string>) {
  const row = db().prepare("SELECT COUNT(*) AS n FROM items").get();
  if (!row || num(row, "n") > 0) return;

  const insert = db().prepare(
    `INSERT INTO items (id, kind, title, category, address, spot, lat, lng, happened_on, description, status, owner_id, created_at, returned_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const now = Date.now();
  for (const [index, item] of DEMO_ITEMS.entries()) {
    const ownerId = await createUser(item.by, `demo-${index + 1}@lostbox.invalid`);
    const createdAt = now - item.daysAgo * 86_400_000 - (DEMO_ITEMS.length - index) * 600_000;
    insert.run(
      newId(), item.kind, item.title, item.category, item.address, item.spot,
      item.pin?.lat ?? null, item.pin?.lng ?? null, isoDaysAgo(item.daysAgo),
      item.description, item.returned ? "returned" : "active", ownerId, createdAt,
      item.returned ? now - 86_400_000 : null,
    );
  }
}
