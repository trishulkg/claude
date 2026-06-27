import fsp from "node:fs/promises";
import type { Word } from "./types";

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export function alignmentToWords(a: Alignment): Word[] {
  const words: Word[] = [];
  let cur = "";
  let start = 0;
  let end = 0;
  let active = false;
  const flush = () => {
    if (cur.trim()) words.push({ text: cur, start, end });
    cur = "";
    active = false;
  };
  let inTag = false;
  for (let i = 0; i < a.characters.length; i++) {
    const ch = a.characters[i];
    if (ch === "<") { flush(); inTag = true; continue; }
    if (inTag) { if (ch === ">") inTag = false; continue; }
    if (/\s/.test(ch)) {
      flush();
      continue;
    }
    if (!active) {
      start = a.character_start_times_seconds[i];
      active = true;
    }
    cur += ch;
    end = a.character_end_times_seconds[i];
  }
  flush();
  return words;
}

interface ElevenResponse {
  audio_base64: string;
  alignment: Alignment;
}

export async function synthesizeVoice(
  script: string,
  deps: { apiKey: string; voiceId: string; mp3Path: string },
): Promise<{ mp3Path: string; words: Word[] }> {
  if (!deps.apiKey) throw new Error("ELEVENLABS_API_KEY is not set.");
  if (!deps.voiceId) throw new Error("ELEVENLABS_VOICE_ID is not set.");
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${deps.voiceId}/with-timestamps`,
    {
      method: "POST",
      headers: { "xi-api-key": deps.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text: script, model_id: "eleven_multilingual_v2" }),
    },
  );
  if (!res.ok) {
    throw new Error(`ElevenLabs API error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const data = (await res.json()) as ElevenResponse;
  await fsp.writeFile(deps.mp3Path, Buffer.from(data.audio_base64, "base64"));
  return { mp3Path: deps.mp3Path, words: alignmentToWords(data.alignment) };
}
