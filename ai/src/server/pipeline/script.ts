import Anthropic from "@anthropic-ai/sdk";

export interface ScriptInput {
  topic: string;
  trendContext?: string[];
}

export function buildScriptPrompt(input: ScriptInput): { system: string; user: string } {
  const system =
    "You are a scriptwriter for short-form Instagram Reels. " +
    "Write a single spoken voiceover script of 35-45 words that fits in 10-15 seconds. " +
    "Audience: Indian men. Tone: punchy and engaging; a Hindi/Hinglish hook is welcome. " +
    "Output ONLY the spoken words as one paragraph. " +
    "No emojis, no hashtags, no stage directions, no scene labels, no surrounding quotes.";
  const trend = input.trendContext?.length
    ? `\n\nTrending captions for this hashtag (for inspiration, do not copy):\n- ${input.trendContext
        .slice(0, 10)
        .join("\n- ")}`
    : "";
  const user = `Write the Reel voiceover script about: ${input.topic}.${trend}`;
  return { system, user };
}

export async function generateScript(
  input: ScriptInput,
  deps: { apiKey: string; model: string },
): Promise<string> {
  if (!deps.apiKey) throw new Error("ANTHROPIC_API_KEY is not set.");
  const { system, user } = buildScriptPrompt(input);
  const client = new Anthropic({ apiKey: deps.apiKey });
  const res = await client.messages.create({
    model: deps.model,
    max_tokens: 1000,
    system,
    messages: [{ role: "user", content: user }],
  });
  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  if (!text) throw new Error("Claude returned an empty script.");
  return text;
}
