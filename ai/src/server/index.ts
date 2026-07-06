import "dotenv/config";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { assertFfmpegAvailable } from "./ffmpeg";
import { buildDeps } from "./deps";
import { generateCarousel } from "./pipeline/run";
import type { SseEvent } from "./pipeline/types";
import { checkAccessCode, sessionCookieHeader, isAuthenticated } from "./auth";

async function main() {
  await assertFfmpegAvailable();
  await fs.mkdir(config.outputDir, { recursive: true });

  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/login", (req, res) => {
    const body = req.body as Partial<{ code: string }>;
    if (!checkAccessCode(body.code)) {
      res.status(401).json({ ok: false });
      return;
    }
    res.setHeader("Set-Cookie", sessionCookieHeader());
    res.json({ ok: true });
  });

  app.get("/api/session", (req, res) => {
    res.json({ authenticated: isAuthenticated(req.headers.cookie) });
  });

  app.post("/api/generate", async (req, res) => {
    if (!isAuthenticated(req.headers.cookie)) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }

    const body = req.body as Partial<{ mode: string; text: string }>;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const emit = (e: SseEvent) => res.write(`data: ${JSON.stringify(e)}\n\n`);

    try {
      if (body.mode !== "hashtag" && body.mode !== "script" && body.mode !== "reddit") {
        throw new Error("Invalid mode.");
      }
      if (body.mode !== "reddit" && typeof body.text !== "string") throw new Error("Missing text.");
      await generateCarousel({ mode: body.mode, text: body.text ?? "" }, buildDeps(), emit, config.outputDir);
    } catch (err) {
      emit({ type: "error", step: "pipeline", error: err instanceof Error ? err.message : String(err) });
    } finally {
      res.end();
    }
  });

  app.use("/output", express.static(config.outputDir));

  const isProd = process.env.NODE_ENV === "production";
  if (isProd) {
    app.use(express.static("dist"));
    app.get("*", (_req, res) => res.sendFile(path.resolve("dist/index.html")));
  } else {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  }

  app.listen(config.port, () => console.log(`▶ http://localhost:${config.port}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
