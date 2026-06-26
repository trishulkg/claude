export function normalizeHashtag(input: string): string {
  const t = input.trim().replace(/^#+/, "").trim();
  if (!t) throw new Error("Hashtag is empty.");
  if (/\s/.test(t)) throw new Error("Hashtag must be a single word (no spaces).");
  return t;
}

export function validateScript(input: string): string {
  const t = input.trim();
  if (!t) throw new Error("Script is empty.");
  if (t.length > 1500) throw new Error("Script is too long (max 1500 characters).");
  return t;
}
