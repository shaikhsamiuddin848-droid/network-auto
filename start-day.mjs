// PC fallback for ▶ Start while the GitHub repo does not exist yet (or to start many at once):
//   node projects/network-auto/start-day.mjs <day 1-3> [parallel=3]      (PC)
//   node projects/network-auto/start-day.mjs <day 1-3> --cloud [gapSeconds=20]   (same as ▶ Start in HQ: GitHub runs research)
// Takes that day's channels from LAUNCH-PLAN.md, queues each channel's first topic and runs the automatic stages up to the
// first gate (research + free-AI draft → waits for Claude's fact check). Logs: projects/<channel>/<slug>/work/start.log.
// Afterwards `cloud.mjs export` (HQ + claude-gates-24x7 see them) and, once the repo exists, `cloud.mjs push <slug>`.
import { readFileSync, readdirSync, existsSync, mkdirSync, openSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { addVideo } from "./studio.mjs";
import { loadState, saveState, loadQueue, saveQueue } from "./lib.mjs";
const ROOT = path.resolve(import.meta.dirname, "../.."), day = Number(process.argv[2] || 1), CLOUD = process.argv[3] === "--cloud", PAR = Number(process.argv[CLOUD ? 4 : 3] || (CLOUD ? 20 : 3));
const byName = {};
for (const id of readdirSync(path.join(ROOT, "channels"))) {
  const f = path.join(ROOT, "channels", id, "profile.json");
  if (existsSync(f)) { const p = JSON.parse(readFileSync(f, "utf8")); if (p.generatedBy) byName[p.displayName] = id; }
}
const ids = []; let d = 0;
for (const line of readFileSync(path.join(import.meta.dirname, "LAUNCH-PLAN.md"), "utf8").split("\n")) {
  const m = line.match(/^\| (\d*) \|[^|]*\| \*\*(.+?)\*\*/); if (!m) continue;
  if (m[1]) d = Number(m[1]);
  if (d === day && byName[m[2]]) ids.push(byName[m[2]]);
}
if (CLOUD) {
  const { slugFor } = await import("./lib.mjs");
  // videos already started elsewhere (HQ button, other Claude sessions) are in the cloud index, not always in the local queue
  const repo = JSON.parse(readFileSync(path.join(import.meta.dirname, "cloud/config.json"), "utf8")).repo;
  const remote = new Set(((await (await fetch(`https://raw.githubusercontent.com/${repo}/main/state/index.json?x=${Date.now()}`)).json()).videos || []).map((v) => v.slug));
  for (const id of ids) {
    const topic = (readFileSync(path.join(ROOT, "channels", id, "topics.md"), "utf8").match(/^\s*1\.\s+(.+)$/m) || [])[1]?.replace(/\*\*/g, "").trim();
    const q = loadQueue(), have = q.videos.find((x) => x.slug === slugFor(id, topic));
    if (remote.has(slugFor(id, topic)) || remote.has(have?.slug)) { console.log(`= ${slugFor(id, topic)} (already in the cloud)`); continue; }
    if (have && have.status !== "queued") { console.log(`= ${have.slug} (already started)`); continue; }
    const r = spawnSync(process.execPath, [path.join(import.meta.dirname, "cloud.mjs"), "start", id, topic], { cwd: ROOT, encoding: "utf8" });
    console.log(((r.stdout || "") + (r.stderr || "")).split("\n").filter((l) => /✓|✗/.test(l)).join(" ") || `? ${id}`);
    await new Promise((res) => setTimeout(res, PAR * 1000));
  }
  console.log("day", day, "started in the cloud"); process.exit(0);
}
const jobs = [];
for (const id of ids) {
  const topic = (readFileSync(path.join(ROOT, "channels", id, "topics.md"), "utf8").match(/^\s*1\.\s+(.+)$/m) || [])[1]?.replace(/\*\*/g, "").trim();
  if (!topic) { console.log(`✗ ${id}: no topic 1`); continue; }
  const v = addVideo({ channel: id, topic }); const st = loadState(v.slug); saveState(st);
  const q = loadQueue(), qv = q.videos.find((x) => x.slug === v.slug); if (qv.status === "queued") { qv.status = "active"; qv.started = new Date().toISOString(); saveQueue(q); }
  if (st.stages?.script?.status === "done") { console.log(`= ${v.slug} (already at the Claude gate)`); continue; }
  jobs.push(v.slug);
}
console.log(`day ${day}: ${ids.length} channels, ${jobs.length} to run, ${PAR} at a time`);
let i = 0;
const run = () => new Promise((res) => {
  const go = () => {
    if (i >= jobs.length) return res();
    const slug = jobs[i++], ch = slug.split("--")[0], dir = path.join(ROOT, "projects", ch, slug, "work");
    mkdirSync(dir, { recursive: true });
    const out = openSync(path.join(dir, "start.log"), "a");
    const p = spawn(process.execPath, [path.join(import.meta.dirname, "studio.mjs"), "next", slug], { cwd: ROOT, stdio: ["ignore", out, out] });
    const t = setTimeout(() => p.kill(), 30 * 60e3);
    p.on("exit", (c) => { clearTimeout(t); console.log(`${c === 0 ? "✓" : "✗"} ${slug}`); go(); });
  };
  go();
});
await Promise.all(Array.from({ length: PAR }, run));
spawnSync(process.execPath, [path.join(import.meta.dirname, "cloud.mjs"), "export"], { cwd: ROOT, stdio: "inherit" });
console.log("day", day, "done");
