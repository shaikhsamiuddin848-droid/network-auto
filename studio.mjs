// Network Auto runner (one pipeline for every NEW channel; the dashboard is Network HQ).
//   node projects/network-auto/studio.mjs add <channel> "<topic>"            queue a video (slug <channel>--<topic>)
//   node projects/network-auto/studio.mjs run <stage> <slug>                 one stage (research | script | voice | photos | renders | plan | draft | delivery | mix | finish)
//   node projects/network-auto/studio.mjs next <slug>                        automatic stages until the next gate (Claude or the user)
//   node projects/network-auto/studio.mjs approve <slug> <approve_script|approve_draft|factcheck|plan> ["note"]
//   node projects/network-auto/studio.mjs reject <slug> <gate> "what to change"
//   node projects/network-auto/studio.mjs status [slug]
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { ROOT, STAGES, loadState, setStage, saveState, loadQueue, saveQueue, slugFor, profileOf, dirOf, cloud } from "./lib.mjs";

const AUTO_STAGES = STAGES.filter((s) => s.who === "auto").map((s) => s.id);
const RUNNABLE = [...AUTO_STAGES, "plan"];

export function addVideo({ channel, topic, wiki, urls, newsQuery }) {
  if (!channel || !topic) throw new Error("channel and topic are needed");
  const p = profileOf(channel); // throws when the channel has no profile
  if (!p.generatedBy) throw new Error(`${channel} is not a Network Auto channel (it has its own pipeline)`);
  const q = loadQueue(), slug = slugFor(channel, topic);
  let v = q.videos.find((x) => x.slug === slug);
  if (!v) { v = { slug, channel, topic: String(topic).slice(0, 200), status: "queued", added: new Date().toISOString().slice(0, 10) }; q.videos.push(v); }
  if (wiki?.length) v.wiki = wiki; if (urls?.length) v.urls = urls; if (newsQuery) v.newsQuery = newsQuery;
  saveQueue(q);
  return v;
}

export async function runStage(stage, slug) {
  if (!RUNNABLE.includes(stage)) throw new Error(`unknown stage ${stage}`);
  const st = loadState(slug);
  if (["voice", "renders", "plan", "draft"].includes(stage) && st.stages.approve_script.status !== "done") throw new Error("approve the script first");
  if (stage === "photos" && st.stages.factcheck.status !== "done") throw new Error("photos start after the Claude script check");
  if (["delivery", "mix", "finish"].includes(stage) && st.stages.approve_draft.status !== "done") throw new Error("approve the draft first");
  if (["research", "script"].includes(stage) && !cloud()) {
    try {
      const { isUp } = await import(new URL("../../scripts/llm.mjs", import.meta.url));
      if (!(await isUp())) spawnSync(process.execPath, [path.join(ROOT, "scripts/llm.mjs"), "start"], { cwd: ROOT, stdio: "ignore", timeout: 120000 });
    } catch {}
  }
  setStage(slug, stage, { status: "running", error: null, started: new Date().toISOString() });
  const t0 = Date.now();
  try {
    const mod = await import(`./stages/${stage}.mjs`);
    const res = await mod.default(slug);
    const after = { status: "done", result: res || null, seconds: Math.round((Date.now() - t0) / 1000) };
    if (stage === "plan") Object.assign(after, { status: "waiting", note: "rough auto plan written; Claude should redo edit.json" });
    setStage(slug, stage, after);
    const nx = { script: "factcheck", renders: "plan", draft: "approve_draft" }[stage];
    if (nx && loadState(slug).stages[nx].status !== "done") setStage(slug, nx, { status: "waiting" });
    return res;
  } catch (e) {
    setStage(slug, stage, { status: "failed", error: String(e.message || e).slice(0, 2000) });
    throw e;
  }
}

export async function next(slug) {
  for (;;) {
    const st = loadState(slug);
    const s = STAGES.find((x) => st.stages[x.id].status !== "done");
    if (!s) {
      const q = loadQueue(), v = q.videos.find((x) => x.slug === slug);
      if (v && v.status === "active") { v.status = "done"; v.doneAt = new Date().toISOString().slice(0, 10); saveQueue(q); }
      console.log("✓ all stages done"); return;
    }
    if (st.stages[s.id].status === "running") { console.log(`… ${s.label} is already running`); return; }
    if (s.who !== "auto") { console.log(`⏸ waiting for ${s.who === "user" ? "the user's approval" : "Claude"}: ${s.label}`); setStage(slug, s.id, { status: "waiting" }); return; }
    console.log(`▶ ${s.label}`);
    await runStage(s.id, slug);
  }
}

export function approve(slug, gate, ok, note = "") {
  const gates = ["approve_script", "approve_draft", "factcheck", "plan"];
  if (!gates.includes(gate)) throw new Error(`gate must be one of ${gates.join(", ")}`);
  if (ok) return setStage(slug, gate, { status: "done", note: note || "approved", error: null });
  setStage(slug, gate, { status: "rejected", note: note || "rejected" });
  return setStage(slug, ["approve_script", "factcheck"].includes(gate) ? "factcheck" : "plan", { status: "waiting", request: note });
}

function status(slug) {
  const slugs = slug ? [slug] : loadQueue().videos.map((v) => v.slug).filter((s) => existsSync(path.join(dirOf(s), "auto.json")));
  for (const s of slugs) {
    const st = loadState(s);
    console.log(`\n${s}`);
    for (const x of STAGES) { const v = st.stages[x.id]; console.log(`  ${{ done: "✓", running: "▶", waiting: "⏸", failed: "✗", rejected: "↩", todo: "·" }[v.status] || "·"} ${x.label.padEnd(26)} ${v.status}${v.error ? " · " + v.error.slice(0, 100) : ""}${v.note ? " · " + v.note.slice(0, 80) : ""}`); }
  }
}

const [cmd, a, b, c] = process.argv.slice(2);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  try {
    if (cmd === "add") { const v = addVideo({ channel: a, topic: b }); saveState(loadState(v.slug)); console.log(`✓ queued ${v.slug}`); }
    else if (cmd === "run") { await runStage(a, b); console.log(`✓ ${a} done`); }
    else if (cmd === "next") await next(a);
    else if (cmd === "approve") { approve(a, b, true, c); console.log(`✓ ${b} approved`); }
    else if (cmd === "reject") { approve(a, b, false, c); console.log(`↩ ${b} sent back`); }
    else if (cmd === "status") status(a);
    else console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 7).join("\n"));
  } catch (e) { console.error("✗", e.message); process.exit(1); }
}
