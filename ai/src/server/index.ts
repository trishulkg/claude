import "dotenv/config";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { assertFfmpegAvailable } from "./ffmpeg";
import { buildDeps } from "./deps";
import { generateReel } from "./pipeline/run";
import type { GenerateInput } from "./pipeline/types";

async function main() {
  await assertFfmpegAvailable();
  await fs.mkdir(config.outputDir, { recursive: true });

  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/generate", (req, res) => {
    const input = req.body as GenerateInput;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const send = (data: object) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    const deps = buildDeps();

    generateReel(input, deps, send, config.outputDir)
      .then(() => res.end())
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        send({ type: "error", step: "unknown", error: message });
        res.end();
      });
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
