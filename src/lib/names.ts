/** "Riya Sharma" becomes "Riya S.", so students' full names aren't shown on public posts. */
export function shortName(
  given: string | undefined,
  family: string | undefined,
  full: string | undefined,
): string {
  const first = given?.trim() || full?.trim().split(/\s+/)[0] || "";
  const initial = family?.trim()[0];
  const name = initial ? `${first} ${initial.toUpperCase()}.` : first;
  return name.length >= 2 ? name.slice(0, 40) : "Lostbox member";
}

/** First letter for avatar circles. */
export function initialOf(name: string): string {
  return name.trim()[0]?.toUpperCase() ?? "?";
}
