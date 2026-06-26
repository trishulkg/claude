import "dotenv/config";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config";

async function main() {
  await fs.mkdir(config.outputDir, { recursive: true });

  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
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
