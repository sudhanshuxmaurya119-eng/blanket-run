import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { TextDecoder } from "node:util";
async function walk(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".local", "artifacts"].includes(entry.name))
      continue;
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) result.push(...(await walk(path)));
    else result.push(path);
  }
  return result;
}
const files = await walk(".");
let checked = 0;
for (const file of files.filter((x) => /\.(mjs|js|html|css)$/.test(x))) {
  new TextDecoder("utf-8", { fatal: true }).decode(await readFile(file));
  if (/\.(mjs|js)$/.test(file)) {
    const check = spawnSync(process.execPath, ["--check", file], {
      encoding: "utf8",
    });
    if (check.status !== 0) throw new Error(`${file}: ${check.stderr}`);
    checked++;
  }
}
const html = await readFile("public/index.html", "utf8"),
  ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
if (new Set(ids).size !== ids.length) throw new Error("Duplicate HTML IDs.");
for (const match of html.matchAll(/(?:src|href)="\/([^"]+)"/g))
  await readFile(`public/${match[1]}`);
await mkdir("artifacts", { recursive: true });
await writeFile(
  "artifacts/build.json",
  JSON.stringify(
    {
      version: "2.0.0",
      checkedAt: new Date().toISOString(),
      javascriptFiles: checked,
      htmlIds: ids.length,
    },
    null,
    2,
  ),
);
console.log(
  `Build verified: ${checked} JavaScript files, ${ids.length} unique HTML IDs, local assets and UTF-8 sources. No bundler required.`,
);
