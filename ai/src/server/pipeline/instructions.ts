const MIN_BREAK = 0.1;
const MAX_BREAK = 3.0;

/** Parse a backtick directive into a pause length in seconds, or null if it isn't a pause. */
export function parsePauseSeconds(instruction: string): number | null {
  const text = instruction.toLowerCase();
  // keywords: pause, wait, gap, break (gap/break are undocumented aliases kept for flexibility)
  if (!/\b(pause|wait|gap|break)\b/.test(text)) return null;
  const m = text.match(/(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|sec|secs|seconds?)?/);
  if (!m) return null;
  let n = parseFloat(m[1]);
  const unit = m[2] ?? "s";
  if (/^ms|^millisecond/.test(unit)) n = n / 1000;
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(MAX_BREAK, Math.max(MIN_BREAK, n));
}

/**
 * Convert inline `backtick` directives in a script:
 * - pause directives -> `<break time="Ns" />`
 * - any other directive -> removed (not spoken)
 * Tidies whitespace left behind.
 */
export function applyInstructions(text: string): string {
  // Match the directive plus any immediately surrounding whitespace and a
  // single trailing comma, so removing/converting it leaves clean text
  // (no stray " ," artifact in the spoken text or captions).
  const replaced = text.replace(/\s*`([^`]+)`\s*,?\s*/g, (_full, inst: string) => {
    const sec = parsePauseSeconds(inst);
    return sec === null ? " " : ` <break time="${sec}s" /> `;
  });
  return replaced
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{2,}/g, "\n")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
}
