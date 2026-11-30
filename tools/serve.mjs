import { createServer } from "node:http";
import { readFile, access } from "node:fs/promises";
import { createSourceZip } from "./archive.mjs";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../dist/", import.meta.url)).replace(
  /[\\/]$/,
  "",
);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/vnd.microsoft.icon",
  ".webmanifest": "application/manifest+json",
  ".md": "text/markdown; charset=utf-8",
  ".zip": "application/zip",
};
const port = Number(process.env.PORT) || 4173;
createServer(async (req, res) => {
  try {
    let pathname = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    if (pathname.endsWith("/")) pathname += "index.html";
    const path = resolve(root, "." + pathname);
    if (!path.startsWith(root + sep)) {
      res.writeHead(404).end();
      return;
    }
    if (pathname === "/downloads/typhoon-lab-edu-v0.1.zip") {
      try {
        await access(path);
      } catch {
        await createSourceZip(resolve(root, ".."), path);
      }
    }
    const file = await readFile(path);
    res
      .writeHead(200, {
        "Content-Type": types[extname(path)] || "application/octet-stream",
      })
      .end(file);
  } catch {
    res.writeHead(404).end("File not found");
  }
}).listen(port, () => console.log("태풍아 불어라!  http://localhost:" + port));
