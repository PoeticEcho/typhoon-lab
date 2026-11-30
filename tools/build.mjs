import { build } from "vite";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createSourceZip } from "./archive.mjs";
const root = fileURLToPath(new URL("..", import.meta.url));
await build({
  root,
  base: "./",
  build: { target: "safari15", outDir: "dist", emptyOutDir: true },
  worker: { format: "es" },
});
await copyFile(join(root, "src", "content", "voice-tracks.json"), join(root, "dist", "tts", "tracks.json"));
const downloads = join(root, "dist", "downloads");
await mkdir(downloads, { recursive: true });
for (const name of ["TUTORIAL_STORYBOARD_KO.md", "ASSET_PRODUCTION_KO.md"])
  await copyFile(join(root, "docs", name), join(downloads, name));
await createSourceZip(root, join(downloads, "typhoon-lab-edu-v0.1.zip"));
