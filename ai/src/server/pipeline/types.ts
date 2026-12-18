export type Mode = "hashtag" | "script" | "reddit";

export interface GenerateInput {
  mode: Mode;
  text: string;
}

export interface Word {
  text: string;
  start: number; // seconds
  end: number; // seconds
}

export interface ScrapedCarousel {
  caption: string;
  views: number;
}

export interface CarouselResult {
  id: string;
  url: string;
}

export type ProgressStep =
  | "scraping"
  | "writing-script"
  | "fetching-jokes"
  | "preparing-script"
  | "generating-voice"
  | "fetching-background"
  | "rendering"
  | "uploading"
  | "exposing"
  | "publishing-instagram"
  | "done";

export type SseEvent =
  | { type: "progress"; step: ProgressStep; label: string }
  | { type: "done"; id: string; url: string }
  | { type: "published"; mediaId: string }
  | { type: "error"; step: string; error: string };

export type Emit = (e: SseEvent) => void;

export interface PipelineDeps {
  scrape(hashtag: string): Promise<ScrapedCarousel[]>;
  generateScript(input: { topic: string; trendContext?: string[] }): Promise<string>;
  prepareScript(rawScript: string): Promise<string>;
  getRedditJoke(): Promise<{ text: string; subreddit: string; permalink: string }>;
  synthesizeVoice(script: string, outDir: string): Promise<{ mp3Path: string; words: Word[] }>;
  deriveBackgroundQuery(script: string): Promise<string>;
  getBackground(outDir: string, contextQuery: string): Promise<string>;
  render(input: { id: string; outDir: string; bgPath: string; voicePath: string; words: Word[] }): Promise<CarouselResult>;
  uploadOutput(filePath: string, id: string): Promise<string>;
}
