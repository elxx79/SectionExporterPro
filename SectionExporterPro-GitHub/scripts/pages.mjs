import { copyFile, mkdir, writeFile } from "node:fs/promises";

await mkdir("docs", { recursive: true });
await copyFile("dist/index.html", "docs/index.html");
await writeFile("docs/.nojekyll", "");
