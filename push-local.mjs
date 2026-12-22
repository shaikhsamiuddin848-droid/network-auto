// Sends every video that was made on the PC (project files only here) to the cloud: release project.tgz + state.
// Skips videos that already have a release and videos whose gate is locked by another Claude session.
//   node projects/network-auto/push-local.mjs [slug ...]
import { readFileSync, existsSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { ROOT, loadQueue } from "./lib.mjs";
const T = readFileSync(path.join(import.meta.dirname, ".env"), "utf8").match(/^NA_GH_TOKEN=(.+)$/m)[1].trim();
const H = { authorization: "Bearer " + T, "user-agent": "network-auto" };
const repo = JSON.parse(readFileSync(path.join(import.meta.dirname, "cloud/config.json"), "utf8")).repo;
const want = process.argv.slice(2);
for (const v of loadQueue().videos) {
  if (want.length && !want.includes(v.slug)) continue;
  const lock = path.join(ROOT, "projects/network-hq/gate-locks", `${v.channel}-${v.slug}.lock`);
  if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs < 3 * 3600e3) { console.log(`= ${v.slug}: gate locked, skipped`); continue; }
  const r = await fetch(`https://api.github.com/repos/${repo}/releases/tags/na-${v.slug}`, { headers: H });
  if (r.ok && !want.length) { console.log(`= ${v.slug}: already in the cloud`); continue; }
  const p = spawnSync(process.execPath, [path.join(import.meta.dirname, "cloud.mjs"), "push", v.slug], { cwd: ROOT, encoding: "utf8" });
  console.log((p.stdout + p.stderr).split(T).join("***").trim().split("\n").filter((l) => /✓|✗|rror/.test(l)).join(" ") || `? ${v.slug}`);
}
