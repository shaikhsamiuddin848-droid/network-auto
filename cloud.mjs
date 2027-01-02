// Network Auto ↔ GitHub (ONE repo for all NEW channels, see PLAN.md). Token: NA_GH_TOKEN in projects/network-auto/.env (never printed).
// Slugs are <channel>--<topic>; state lives in state/<channel>/<slug>/ + state/index.json (what Network HQ reads).
//   node projects/network-auto/cloud.mjs sync               PC: refresh engine/ (+ in "pc" mode: apply dashboard actions, run stages, push state)
//   node projects/network-auto/cloud.mjs engine             copy the render engine (scripts, kits, profile, music) into engine/
//   node projects/network-auto/cloud.mjs job <slug>          GitHub Actions (pipeline.yml): one video, PC off
//   node projects/network-auto/cloud.mjs render <slug> [draft|delivery]   bundle → release na-<slug> → render.yml (one job per scene + mix)
//   node projects/network-auto/cloud.mjs wait <slug>         wait for that render, download the final mp4 + srt into output/<channel>/
//   node projects/network-auto/cloud.mjs preview <slug>      720p draft preview → release (watch the draft on the phone)
//   node projects/network-auto/cloud.mjs start <channel> "<topic>"   queue + start a video in the cloud (same as ▶ Start in HQ)
//   node projects/network-auto/cloud.mjs push <slug>         PC: after a Claude gate answer was applied, send it back up + continue in the cloud
//   node projects/network-auto/cloud.mjs pull <slug>         PC: restore a cloud video's project files (release project.tgz) for Claude Code
//   node projects/network-auto/cloud.mjs approve|reject <slug> <gate> [note]   PC: same as the dashboard button
//   node projects/network-auto/cloud.mjs pc-voice [slug]     PC: voice with the root .env key while the AI33_API_KEY repo secret is missing (sync does it too)
//   node projects/network-auto/cloud.mjs runs                last cloud runs
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, copyFileSync, statSync, rmSync, cpSync } from "node:fs";
import { execFileSync, spawnSync, spawn } from "node:child_process";
import path from "node:path";
import { ROOT, AUTO, OUTof, chOf, STAGES, readJson, writeJson, loadState, setStage, saveState, queueFile, loadQueue, saveQueue, dirOf, sleep } from "./lib.mjs";
import { portfolio } from "./gen-channels.mjs";

const env = Object.fromEntries((existsSync(path.join(AUTO, ".env")) ? readFileSync(path.join(AUTO, ".env"), "utf8") : "").split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const cfg = readJson(path.join(AUTO, "cloud/config.json"), {});
const REPO = cfg.repo;
const TOKEN = env.NA_GH_TOKEN || process.env.NA_GH_TOKEN;
const TAG = (slug) => `na-${slug}`;
const need = () => { if (!TOKEN || !REPO) { console.error("NA_GH_TOKEN (projects/network-auto/.env) or repo (cloud/config.json) missing"); process.exit(1); } };

// ---------------------------------------------------------------- GitHub (curl: Node fetch times out on the PC)
export function gh(p, { method = "GET", body, file, accept = "application/vnd.github+json", upload = false, raw = false, tries = 5 } = {}) {
  need();
  const url = upload ? p : `https://api.github.com/repos/${REPO}${p}`;
  for (let i = 1; ; i++) {
    const args = ["-s", "-L", "-m", upload ? "10800" : "90", "-X", method, "-H", `Authorization: Bearer ${TOKEN}`, "-H", `Accept: ${accept}`, "-H", "X-GitHub-Api-Version: 2022-11-28", "-w", "\n%{http_code}"];
    if (body !== undefined) args.push("-H", "Content-Type: application/json", "--data-binary", "@-");
    if (file) args.push("-H", "Content-Type: application/octet-stream", "--data-binary", `@${file}`);
    const r = spawnSync("curl", [...args, url], { input: body !== undefined ? JSON.stringify(body) : undefined, maxBuffer: 1 << 30 });
    const buf = r.stdout || Buffer.alloc(0), cut = buf.lastIndexOf(10), code = +buf.subarray(cut + 1).toString(), out = buf.subarray(0, cut);
    if (code >= 200 && code < 300) return raw ? out : out.length ? JSON.parse(out.toString()) : {};
    if (code === 404 && method === "GET") return null;
    if (i >= tries || (code >= 400 && code < 500 && code !== 429)) throw new Error(`GitHub ${method} ${p.slice(0, 80)} → ${code}: ${out.toString().slice(0, 300)}`);
    spawnSync(process.execPath, ["-e", `setTimeout(()=>{},${6000 * i})`]);
  }
}
function git(...a) {
  for (let i = 1; ; i++) {
    try {
      if (process.env.GITHUB_ACTIONS) return execFileSync("git", a, { cwd: AUTO, stdio: ["ignore", "pipe", "pipe"] }).toString();
      need();
      return execFileSync("git", ["-c", "credential.helper=", "-c", `http.extraHeader=Authorization: Basic ${Buffer.from("x-access-token:" + TOKEN).toString("base64")}`, ...a], { cwd: AUTO, stdio: ["ignore", "pipe", "pipe"] }).toString();
    } catch (e) {
      const msg = String(e.stderr || e.message);
      if (i >= 5 || !/Failed to connect|Could not resolve|timed out|Connection reset|early EOF|unexpected disconnect|RPC failed|SSL|index\.lock|cannot lock ref/i.test(msg)) throw new Error(msg.replace(/Authorization: Basic \S+/g, "Authorization: ***").trim());
      execFileSync(process.execPath, ["-e", `setTimeout(()=>{},${10000 * i})`]);
    }
  }
}
function pushRetry() {
  for (let i = 1; ; i++) {
    try { git("push", "-q", "origin", "main"); return; }
    catch (e) {
      if (i >= 6) throw e;
      // many writers (cloud jobs, PC, Claude gates): on a clash our own commit wins, then state/index.json is rebuilt
      // from the per-video state files (exportState keeps the newest auto.json of every video), so nobody's progress is lost
      try { git("pull", "--rebase", "--autostash", "-X", "theirs", "origin", "main"); }
      catch { try { git("rebase", "--abort"); } catch {} git("fetch", "-q", "origin", "main"); git("reset", "--soft", "origin/main"); git("checkout", "origin/main", "--", "state"); }
      exportState(); git("add", "-A", "state", "queue.json", "cloud/applied.json");
      if (git("status", "--porcelain").trim()) git("commit", "-q", "-m", "state reindex " + new Date().toISOString().slice(0, 16));
    }
  }
}

// ---------------------------------------------------------------- engine/ = what the cloud needs, laid out like the AI Video folder
export function engine() {
  const E = path.join(AUTO, "engine");
  const files = ["scripts/render-scenes.sh", "scripts/mix-explainer.mjs", "scripts/explainer.mjs", "scripts/ai33-tts.mjs", "scripts/publish-kit.mjs", "scripts/lib.mjs", "scripts/llm.mjs", "scripts/kaggle.mjs",
    "graphics/package.json", "graphics/hyperframes.json", "graphics/meta.json", "graphics/index.html",
    "channels/portfolio.csv", "graphics/assets/explainer/kit.js", "graphics/assets/network/nw.js", "graphics/compositions/network-brand/thumb.html"];
  for (const r of portfolio().filter((r) => r.status === "NEW")) for (const f of ["profile.json", "rules.md", "topics.md", "music.json"]) files.push(`channels/${r.id}/${f}`);
  for (const r of portfolio()) { // the 10 old channels: their Start settings travel as profile.json
    const a = `channels/${r.id}/auto-profile.json`; if (!existsSync(path.join(ROOT, a))) continue;
    for (const f of ["rules.md", "topics.md", "music.json"]) files.push(`channels/${r.id}/${f}`);
    mkdirSync(path.join(E, "channels", r.id), { recursive: true }); copyFileSync(path.join(ROOT, a), path.join(E, "channels", r.id, "profile.json"));
  }
  for (const f of files) { const s = path.join(ROOT, f), d = path.join(E, f); if (!existsSync(s)) continue; mkdirSync(path.dirname(d), { recursive: true }); copyFileSync(s, d); }
  return E;
}

// ---------------------------------------------------------------- state/ = small files the online dashboard reads
const STATE = path.join(AUTO, "state");
const sdir = (slug) => path.join(STATE, chOf(slug), slug);
function fillRow(row, st, dir, rel) {
  const cur = STAGES.find((x) => st.stages[x.id]?.status !== "done");
  Object.assign(row, { stages: Object.fromEntries(STAGES.map((x) => [x.id, st.stages[x.id]?.status || "todo"])), since: cur ? st.stages[cur.id]?.at || st.stages[cur.id]?.started || null : null, stage: cur?.id || "done", stageStatus: cur ? st.stages[cur.id]?.status : "done", who: cur?.who || null, error: cur ? st.stages[cur.id]?.error?.slice(0, 300) || null : null,
    title: readJson(path.join(dir, "publish.json"), {}).title || null, updated: st.updated || null, preview: rel?.draftPreview || null, final: rel?.final || null });
}
const upMark = (slug) => path.join(dirOf(slug), "work/uploading");
const uploading = (slug) => { try { return Date.now() - statSync(upMark(slug)).mtimeMs < 3 * 3600e3; } catch { return false; } };
export function exportState() {
  mkdirSync(STATE, { recursive: true });
  const q = loadQueue(), index = [];
  writeJson(path.join(STATE, "queue.json"), q);
  for (const t of q.videos) {
    const row = { slug: t.slug, channel: t.channel, topic: t.topic, status: t.status, added: t.added, youtube: t.youtube || null, uploadedAt: t.uploadedAt || null };
    index.push(row);
    // state/ is newer, or the only copy here (a cloud run holds just its own video; the PC may hold an old one): keep it, never overwrite it
    const old = sdir(t.slug), so = readJson(path.join(old, "auto.json"), null), mineF = path.join(dirOf(t.slug), "auto.json");
    if (uploading(t.slug) || !existsSync(mineF) || (so && String(so.updated || "") > String(readJson(mineF, {}).updated || ""))) {
      if (so) fillRow(row, so, old, readJson(path.join(old, "release.json"), null));
      continue;
    }
    const d = dirOf(t.slug), S = sdir(t.slug), OUT = OUTof(t.slug); mkdirSync(S, { recursive: true });
    const cp = (src, dst = path.basename(src)) => { if (existsSync(src)) copyFileSync(src, path.join(S, dst)); };
    cp(path.join(d, "auto.json")); cp(path.join(d, "script.md")); cp(path.join(d, "factcheck.md")); cp(path.join(d, "publish.json")); cp(path.join(d, "research/sources.json"), "sources.json");
    const sheet = path.join(d, "work/check/sheet-draft.jpg");
    if (existsSync(sheet)) spawnSync("ffmpeg", ["-v", "error", "-y", "-i", sheet, "-vf", "scale=1600:-2", "-q:v", "5", path.join(S, "sheet-draft.jpg")]);
    for (const f of existsSync(OUT) ? readdirSync(OUT).filter((f) => f.startsWith(t.slug + ".") && /\.(jpg|txt|srt)$/.test(f)) : []) cp(path.join(OUT, f), f.slice(t.slug.length + 1));
    const rel = readJson(path.join(d, "work/release.json"), null); if (rel) writeJson(path.join(S, "release.json"), rel);
    const st = readJson(path.join(d, "auto.json"), { stages: {} });
    fillRow(row, st, d, rel);
    for (const gate of ["factcheck", "plan"]) {
      const pf = path.join(S, `packet-${gate}.txt`);
      if (st.stages[gate]?.status !== "waiting") { rmSync(pf, { force: true }); continue; }
      try { writeFileSync(pf, buildPacketSync(t.slug, gate)); } catch (e) { console.log(`· no ${gate} packet for ${t.slug}: ${e.message.slice(0, 100)}`); }
      if (gate === "plan" && existsSync(path.join(d, "work/photos"))) for (const f of readdirSync(path.join(d, "work/photos")).filter((f) => /^contact-\d+\.jpg$/.test(f))) spawnSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(d, "work/photos", f), "-q:v", "4", path.join(S, f)]);
    }
    if (st.stages.plan?.status === "done") for (const f of readdirSync(S).filter((f) => /^contact-\d+\.jpg$/.test(f))) rmSync(path.join(S, f));
  }
  writeJson(path.join(STATE, "index.json"), { updated: new Date().toISOString(), repo: REPO, videos: index });
}
let buildPacketSync = () => { throw new Error("packet module not loaded"); };
export const loadPacket = async () => { const m = await import("./packet.mjs"); buildPacketSync = (s, g) => m.buildPacket(s, g).text; return m; };

// ---------------------------------------------------------------- dashboard actions (state/inbox.json, written by the Worker)
const appliedFile = path.join(AUTO, "cloud/applied.json");
export async function addTopic(a) { const { addVideo } = await import("./studio.mjs"); const v = addVideo(a); saveState(loadState(v.slug)); return v.slug; } // auto.json = the video exists for job()
export async function applyInbox(onlySlug) {
  const { applyAnswer } = await loadPacket();
  const { approve } = await import("./studio.mjs");
  const inbox = readJson(path.join(STATE, "inbox.json"), []), applied = new Set(readJson(appliedFile, []));
  const started = [];
  for (const a of inbox) {
    if (applied.has(a.id) || (onlySlug && a.slug !== onlySlug)) continue;
    applied.add(a.id);
    try {
      if (a.type === "add") { console.log(`✓ added ${await addTopic(a)}`); continue; }
      if (a.type === "start" && a.channel && a.topic) a.slug = await addTopic(a); // ▶ Start on a channel in HQ: topic from its bank
      const q = loadQueue(), t = q.videos.find((x) => x.slug === a.slug);
      if (!t) continue;
      if (a.type === "start") { t.status = "active"; t.started = a.at || new Date().toISOString(); saveQueue(q); saveState(loadState(a.slug)); started.push(a.slug); }
      else if (a.type === "approve" || a.type === "reject") { approve(a.slug, a.gate, a.type === "approve", a.type === "approve" ? `approved online${a.note ? ": " + a.note : ""}` : a.note || "sent back online"); if (a.type === "approve") started.push(a.slug); }
      else if (a.type === "uploaded") { t.status = "uploaded"; t.uploadedAt = (a.at || new Date().toISOString()).slice(0, 10); if (a.url) t.youtube = a.url; saveQueue(q); }
      else if (a.type === "run") { // a failed stage is run again
        const st = loadState(a.slug); for (const x of STAGES) if (st.stages[x.id].status === "failed") setStage(a.slug, x.id, { status: "todo", error: null });
        started.push(a.slug);
      }
      else if (a.type === "redo") {
        const i = STAGES.findIndex((x) => x.id === a.stage); if (i < 0) throw new Error("unknown stage " + a.stage);
        for (const x of STAGES.slice(i)) setStage(a.slug, x.id, { status: "todo", result: null, error: null, request: null, note: x.id === a.stage ? "redo: " + (a.note || "") : null });
        started.push(a.slug);
      }
      else if (a.type === "answer") {
        const f = path.join(sdir(a.slug), `answer-${a.gate}.txt`);
        try { await applyAnswer(a.slug, a.gate, readFileSync(f, "utf8")); if (a.gate === "plan") started.push(a.slug); }
        catch (e) { setStage(a.slug, a.gate, { status: "waiting", error: e.message.slice(0, 1500) }); }
      }
      console.log(`✓ applied ${a.type} ${a.slug}${a.gate ? " " + a.gate : ""}`);
    } catch (e) { console.log(`✗ ${a.type} ${a.slug}: ${e.message}`); }
  }
  writeJson(appliedFile, [...applied]);
  return [...new Set(started)];
}

// ---------------------------------------------------------------- PC
export async function sync() {
  if (!existsSync(path.join(AUTO, ".git"))) throw new Error("projects/network-auto is not a git repo yet (see PLAN.md → Setup)");
  git("pull", "--rebase", "--autostash", "origin", "main");
  engine(); git("add", "-A", "engine");
  if (git("status", "--porcelain", "engine").trim()) { git("commit", "-q", "-m", "engine update from the PC"); pushRetry(); console.log("pushed engine"); }
  else if (+git("rev-list", "--count", "origin/main..HEAD").trim()) { pushRetry(); console.log("pushed code changes"); } // commits made on this PC
  if (cfg.runIn !== "pc") { if (!process.argv.includes("code")) await pcVoice(); console.log("cloud mode: videos run in GitHub Actions"); return; }
  await loadPacket();
  const go = await applyInbox();
  for (const t of loadQueue().videos.filter((t) => t.status === "active")) {
    const st = loadState(t.slug), nxt = STAGES.find((x) => st.stages[x.id].status !== "done");
    if (!nxt || nxt.who !== "auto" || Object.values(st.stages).some((v) => v.status === "running")) continue;
    if (go.includes(t.slug) || nxt.id !== "draft") { console.log(`▶ ${t.slug}: ${nxt.label}`); spawn(process.execPath, [path.join(AUTO, "studio.mjs"), "next", t.slug], { cwd: ROOT, detached: true, stdio: "ignore", windowsHide: true }).unref(); }
  }
  exportState();
  git("add", "-A");
  if (git("status", "--porcelain").trim()) { git("commit", "-q", "-m", `sync ${new Date().toISOString().slice(0, 16)}`); pushRetry(); console.log("pushed"); }
}
// restore a cloud video on the PC (for Claude Code at a gate, or a hand fix): project files from the release, state from the repo
// PC: several Claude sessions + night.mjs share this checkout, so git work takes turns (a lock older than 20 min is a dead process)
let held = 0;
function turn(fn) {
  if (process.env.GITHUB_ACTIONS || held) return fn();
  const lock = path.join(AUTO, ".git", "na-pc.lock");
  for (;;) {
    try { mkdirSync(lock); break; } catch (e) {
      if (e.code !== "EEXIST" && e.code !== "EPERM") throw e;
      try { if (Date.now() - statSync(lock).mtimeMs > 20 * 60e3) { rmSync(lock, { recursive: true, force: true }); continue; } } catch {}
      spawnSync(process.execPath, ["-e", "setTimeout(()=>{},1500)"]);
    }
  }
  held++;
  try { return fn(); } finally { held--; rmSync(lock, { recursive: true, force: true }); }
}
export const pull = (slug) => turn(() => pullNow(slug));
function pullNow(slug) {
  git("pull", "--rebase", "--autostash", "origin", "main");
  const tgz = path.join(ROOT, `project-${slug}.tgz`);
  const rel = gh(`/releases/tags/${TAG(slug)}`), a = (rel?.assets || []).find((x) => x.name === "project.tgz");
  if (!a) throw new Error(`no project.tgz in release ${TAG(slug)} yet`);
  execFileSync("curl", ["-s", "-f", "-L", "-m", "900", "--retry", "5", "-o", tgz, a.browser_download_url]);
  execFileSync("tar", ["-xzf", path.basename(tgz)], { cwd: ROOT, stdio: "inherit" }); // relative path: Windows tar reads "C:" as a host
  rmSync(tgz, { force: true });
  console.log(`✓ projects/${chOf(slug)}/${slug} restored from the cloud`);
}

// send a cloud video's project + state back up and let pipeline.yml carry on (after a step done on the PC)
// the upload (minutes on a home line) does not hold the lock, only the git work does
export const pushBack = (slug, msg) => { packProject(slug); turn(() => pushBackNow(slug, msg)); };
function pushBackNow(slug, msg) {
  // a finished video with a step set back to todo must run again: job() skips everything that is not active in the queue
  const q = loadQueue(), v = q.videos.find((x) => x.slug === slug);
  if (v?.status === "done" && Object.values(loadState(slug).stages).some((x) => x.status === "todo")) { v.status = "active"; delete v.doneAt; saveQueue(q); }
  exportState();
  git("add", "-A", "state", "queue.json", "cloud/applied.json");
  if (git("status", "--porcelain").trim()) { git("commit", "-q", "-m", `${msg} ${new Date().toISOString().slice(0, 16)}`); pushRetry(); }
  gh("/actions/workflows/pipeline.yml/dispatches", { method: "POST", body: { ref: "main", inputs: { slug } } });
  console.log(`✓ ${slug}: pushed, cloud pipeline started`);
}
// approve / send back a gate of a cloud video from the PC (same effect as the dashboard button)
export async function approveCloud(slug, gate, ok, note) {
  await loadPacket();
  pull(slug);
  const { approve } = await import("./studio.mjs");
  approve(slug, gate, ok, note);
  pushBack(slug, `${ok ? "approve" : "reject"} ${gate} ${slug} (PC)`);
}
// Fallback while the AI33_API_KEY repo secret is missing: a cloud video whose voice failed only on that key
// (or, with a slug, one approved and waiting for voice) gets its voice on the PC with the root .env key,
// then goes back to the release and the cloud pipeline continues (photos, renders → scene-plan gate).
export async function pcVoice(only) {
  turn(() => git("pull", "-q", "--rebase", "--autostash", "origin", "main")); // the cloud's latest state, not this PC's old copy
  const rootEnv = path.join(ROOT, ".env");
  if (!existsSync(rootEnv) || !/^AI33_API_KEY=\S+/m.test(readFileSync(rootEnv, "utf8"))) { if (only) console.log("· no AI33_API_KEY in the root .env"); return []; }
  await loadPacket();
  const done = [];
  for (const t of loadQueue().videos.filter((t) => t.status === "active" && (!only || t.slug === only))) {
    const st = readJson(path.join(sdir(t.slug), "auto.json"), null);
    if (!st) continue;
    const v = st.stages.voice || {};
    const missing = v.status === "failed" && /AI33_API_KEY is missing/.test(v.error || "");
    const ready = only && st.stages.approve_script?.status === "done" && !["done", "running"].includes(v.status);
    if (!missing && !ready) continue;
    console.log(`▶ ${t.slug}: voice on the PC (repo secret AI33_API_KEY missing)`);
    pull(t.slug);
    setStage(t.slug, "voice", { status: "todo", error: null, note: "run on the PC (repo secret AI33_API_KEY missing)" });
    const r = spawnSync(process.execPath, [path.join(AUTO, "studio.mjs"), "run", "voice", t.slug], { cwd: ROOT, stdio: "inherit" });
    if (r.status) { console.log(`✗ ${t.slug}: voice failed on the PC`); process.exitCode = 1; continue; }
    pushBack(t.slug, `voice ${t.slug} (PC)`);
    done.push(t.slug);
  }
  return done;
}

// Fiction channels (E5) cannot be made from real photos: their AI stills run on the PC's Kaggle login while the cloud has none.
export async function pcRenders(slug) {
  await loadPacket();
  pull(slug);
  const s = loadState(slug).stages.renders || {};
  if (!(s.status === "failed" && /KAGGLE login is missing/.test(s.error || ""))) return console.log(`· ${slug}: no AI stills to make on the PC`);
  setStage(slug, "renders", { status: "todo", error: null, note: "run on the PC (no Kaggle login in the cloud)" });
  const r = spawnSync(process.execPath, [path.join(AUTO, "studio.mjs"), "run", "renders", slug], { cwd: ROOT, stdio: "inherit" });
  if (r.status) throw new Error("AI stills failed on the PC");
  pushBack(slug, `renders ${slug} (PC)`);
}

// ---------------------------------------------------------------- releases (bundles, scene renders, previews, finals)
function release(slug) {
  return gh(`/releases/tags/${TAG(slug)}`) || gh("/releases", { method: "POST", body: { tag_name: TAG(slug), name: `${chOf(slug)}: ${slug.split("--")[1]}`, body: "Project + render files (made by Network Auto).", prerelease: true } });
}
// The new file is uploaded under another name first and only then takes the place of the old one: a long upload or a broken one never leaves the release without it.
function uploadAsset(rel, file, name = path.basename(file)) {
  const list = () => gh(`/releases/${rel.id}/assets?per_page=100`) || [], drop = (n) => { for (const x of list().filter((x) => x.name === n)) gh(`/releases/assets/${x.id}`, { method: "DELETE" }); };
  const tmp = "new-" + name;
  drop(tmp);
  const a = gh(rel.upload_url.replace(/\{.*\}$/, "") + `?name=${encodeURIComponent(tmp)}`, { method: "POST", file, upload: true });
  if (a.size !== undefined && a.size !== statSync(file).size) throw new Error(`${name}: only ${a.size} of ${statSync(file).size} bytes arrived`);
  drop(name);
  const b = gh(`/releases/assets/${a.id}`, { method: "PATCH", body: { name } });
  console.log(`✓ uploaded ${name} (${(statSync(file).size / 1e6).toFixed(0)} MB)`);
  return b;
}
function noteRelease(slug, patch) { const f = path.join(dirOf(slug), "work/release.json"); writeJson(f, { ...readJson(f, {}), ...patch, repo: REPO, tag: TAG(slug) }); }
export function preview(slug) {
  const src = path.join(dirOf(slug), "work/draft/draft-mix.mp4"), dst = path.join(dirOf(slug), "work/draft/draft-preview.mp4");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-vf", "scale=1280:-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", dst]);
  const a = uploadAsset(release(slug), dst);
  noteRelease(slug, { draftPreview: a.browser_download_url });
  return a.browser_download_url;
}
export function render(slug, quality = "delivery", only = []) {
  const tmp = path.join(dirOf(slug), "work/bundle"); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  const put = (r) => { const s = path.join(ROOT, r); if (existsSync(s)) cpSync(s, path.join(tmp, r), { recursive: true }); };
  put(`graphics/compositions/${slug}`); put(`graphics/assets/${slug}`);
  for (const f of ["vo", "video.json", "work/music-bed.mp3", "work/fx-bed.mp3", "script.md", "publish.json"]) put(`projects/${chOf(slug)}/${slug}/${f}`);
  const tgz = path.join(dirOf(slug), "work/bundle.tgz");
  execFileSync("tar", ["-czf", "../bundle.tgz", "."], { cwd: tmp, stdio: "inherit" });
  const rel = release(slug);
  const all = only.length ? only : readdirSync(path.join(ROOT, "graphics/compositions", slug)).filter((f) => /^scene-\d\d\.html$/.test(f)).map((f) => f.slice(6, 8));
  // every scene was rendered from this same draft and only the join failed: join again, do not render hours again
  const as = gh(`/releases/${rel.id}/assets?per_page=100`) || [], b0 = as.find((a) => a.name === "bundle.tgz"), draftAt = loadState(slug).stages.draft?.at || "9";
  const old = readJson(path.join(dirOf(slug), "work/release.json"), {});
  const reuse = !only.length && quality === "delivery" && old.quality === "delivery" && b0 && b0.updated_at > draftAt && all.every((n) => as.some((a) => a.name === `scene-${n}.mp4` && a.updated_at > b0.updated_at));
  if (!reuse) uploadAsset(rel, tgz, "bundle.tgz");
  const scenes = reuse ? [] : all;
  const started = new Date(Date.now() - 20000).toISOString(); // before the start: GitHub's created_at can be a second earlier than our clock and waitRender would then never find its run
  gh("/actions/workflows/render.yml/dispatches", { method: "POST", body: { ref: "main", inputs: { slug, quality, scenes: JSON.stringify(scenes) } } });
  noteRelease(slug, { renderStarted: started, quality });
  console.log(`started cloud ${quality} render of ${slug} (${reuse ? "join only, scenes reused" : scenes.length + " scenes"})`);
}
export async function waitRender(slug, { maxHours = 5 } = {}) {
  const since = readJson(path.join(dirOf(slug), "work/release.json"), {}).renderStarted || new Date(Date.now() - 3600e3).toISOString();
  const t0 = Date.now();
  for (;;) {
    const runs = gh(`/actions/workflows/render.yml/runs?per_page=60`)?.workflow_runs || [];
    const run = runs.find((r) => r.created_at >= since.slice(0, 19) && (r.display_title || "").includes(slug));
    if (run && run.status === "completed") {
      if (run.conclusion !== "success") throw new Error(`cloud render ${run.conclusion}: ${run.html_url}`);
      const assets = gh(`/releases/${release(slug).id}/assets?per_page=100`) || [];
      const OUT = OUTof(slug); mkdirSync(OUT, { recursive: true });
      for (const a of assets.filter((a) => a.name.startsWith(slug + "."))) {
        execFileSync("curl", ["-s", "-L", "-f", "-m", "1200", "--speed-limit", "50000", "--speed-time", "60", "--retry", "5", "--retry-all-errors", "-o", path.join(OUT, a.name), a.browser_download_url]);
        console.log(`✓ downloaded ${a.name}`);
        if (a.name.endsWith(".mp4")) noteRelease(slug, { final: a.browser_download_url });
      }
      return run.html_url;
    }
    if (Date.now() - t0 > maxHours * 3600e3) throw new Error("cloud render still not finished after " + maxHours + " h");
    await sleep(60000);
  }
}

// ---------------------------------------------------------------- GitHub Actions job (pipeline.yml): one video, PC off
// small update from the PC (LIGHT=1, tools/send.mjs … light): only text files and files newer than the cloud's project.tgz; pipeline.yml unpacks patch.tgz over the project.
// Use it when pictures already in the cloud only change places. It cannot delete files, but pipeline.yml removes scene files that are no longer in edit.json.
function packPatch(slug) {
  const rel = release(slug), base = (gh(`/releases/${rel.id}/assets?per_page=100`) || []).find((a) => a.name === "project.tgz");
  if (!base) return false;
  const since = Date.parse(base.updated_at) - 3600e3, skip = /(^|\/)work\/(draft\/[^/]*\.mp4$|delivery|uploading|bundle|kaggle-|photos\/t(\/|$))|\.tgz$/, list = [];
  const walk = (r) => { for (const e of readdirSync(path.join(ROOT, r), { withFileTypes: true })) { const q = r + "/" + e.name; if (skip.test(q)) continue; if (e.isDirectory()) { walk(q); continue; } const st = statSync(path.join(ROOT, q)); if (st.mtimeMs > since || (st.size < 400e3 && /\.(json|html|md|txt|srt|js|css)$/i.test(q))) list.push(q); } };
  for (const r of [`projects/${chOf(slug)}/${slug}`, `graphics/compositions/${slug}`, `graphics/assets/${slug}`]) if (existsSync(path.join(ROOT, r))) walk(r);
  const tgz = path.join(ROOT, `project-${slug}-patch.tgz`), names = path.join(ROOT, `project-${slug}-patch.txt`);
  try { writeFileSync(names, list.join("\n") + "\n"); execFileSync("tar", ["-czf", path.basename(tgz), "-T", path.basename(names)], { cwd: ROOT, stdio: "inherit" }); console.log(`small update: ${list.length} files`); uploadAsset(rel, tgz, "patch.tgz"); } finally { rmSync(tgz, { force: true }); rmSync(names, { force: true }); }
  return true;
}
function packProject(slug) {
  if (!process.env.GITHUB_ACTIONS && process.env.LIGHT === "1" && packPatch(slug)) return;
  const all = [`projects/${chOf(slug)}/${slug}`, `graphics/compositions/${slug}`, `graphics/assets/${slug}`].filter((p) => existsSync(path.join(ROOT, p)));
  const parts = process.env.NA_CLOUD === "1" ? all : all.slice(0, 1); // from the PC (slow upload) only the project: draft, delivery and finish copy the pictures into graphics/ again (buildScenes)
  if (!parts.length) return;
  const tgz = path.join(ROOT, `project-${slug}.tgz`);
  if (!process.env.GITHUB_ACTIONS) { mkdirSync(path.dirname(upMark(slug)), { recursive: true }); writeFileSync(upMark(slug), ""); }
  try { execFileSync("tar", ["-czf", path.basename(tgz), "--exclude=work/draft/*.mp4", "--exclude=work/delivery", "--exclude=work/uploading", "--exclude=work/bundle", "--exclude=*.tgz", "--exclude=work/kaggle-*", "--exclude=work/photos/t", ...parts], { cwd: ROOT, stdio: "inherit" }); } catch (e) { rmSync(tgz, { force: true }); rmSync(upMark(slug), { force: true }); throw e; } // disk full: no half-made package stays behind
  try { uploadAsset(release(slug), tgz, "project.tgz"); } finally { rmSync(upMark(slug), { force: true }); if (!process.env.GITHUB_ACTIONS) rmSync(tgz, { force: true }); }
  rmSync(tgz, { force: true });
}
function uploadOutputs(slug) {
  const OUT = OUTof(slug);
  if (!existsSync(OUT)) return;
  const files = readdirSync(OUT).filter((f) => f.startsWith(slug + ".") && !f.endsWith(".mp4"));
  if (files.length) { const rel = release(slug); for (const f of files) uploadAsset(rel, path.join(OUT, f)); }
}
// Save this video's state from the cloud. Many runs, dashboard clicks and the PC push to this one repo at the same time and the
// rebase then conflicts on state/ files: start again from the remote, put back this video's queue entry + applied ids, re-export.
// (mine/applied are read BEFORE the push: after a failed rebase the files hold conflict markers and are not valid JSON.)
function pushState(slug) {
  const mine = loadQueue().videos.find((x) => x.slug === slug), applied = readJson(appliedFile, []);
  for (let i = 1; ; i++) {
    exportState();
    git("add", "-A", "state", "queue.json", "cloud/applied.json");
    if (!git("status", "--porcelain", "state", "queue.json", "cloud/applied.json").trim()) return;
    git("commit", "-q", "-m", `cloud: ${slug} ${new Date().toISOString().slice(0, 16)}`);
    try {
      if (process.env.GITHUB_ACTIONS) git("push", "-q", "origin", "main"); else pushRetry();
      console.log("state pushed"); return;
    } catch (e) {
      if (i >= 12 || !process.env.GITHUB_ACTIONS) throw e; // only on the throwaway cloud checkout: never reset the PC's working copy
      console.log("· another run pushed first, merging with the remote state and trying again");
      spawnSync(process.execPath, ["-e", `setTimeout(()=>{},${Math.round(500 + Math.random() * 2500 * i)})`]);
      git("fetch", "-q", "origin", "main"); git("reset", "-q", "--hard", "origin/main");
      const q = loadQueue(), at = q.videos.findIndex((x) => x.slug === slug);
      if (mine) { if (at >= 0) q.videos[at] = mine; else q.videos.push(mine); saveQueue(q); }
      writeJson(appliedFile, [...new Set([...readJson(appliedFile, []), ...applied])]);
    }
  }
}
export async function job(slug) {
  await loadPacket();
  let failure = null;
  try {
    await applyInbox(slug);
    const t = loadQueue().videos.find((x) => x.slug === slug);
    // "done" but a step is open again (redo): it is made again: active, else the cloud would skip it
    if (t?.status === "done" && STAGES.some((x) => loadState(slug).stages[x.id]?.status !== "done")) {
      const q = loadQueue(), k = q.videos.find((x) => x.slug === slug);
      k.status = t.status = "active"; delete k.doneAt; saveQueue(q);
    }
    if (!t) console.log(`${slug} is not in the queue (yet): nothing to run`);
    else if (t.status === "active") {
      // a video started from the PC or HQ has no project files in the cloud yet (no release): create its state here
      if (!existsSync(path.join(dirOf(slug), "auto.json"))) { saveState(loadState(slug)); console.log(`${slug}: new video, state created`); }
      // one cloud run per video at a time: a step still "running" here belongs to a run that was cut off
      if (process.env.GITHUB_ACTIONS) for (const x of STAGES) if (loadState(slug).stages[x.id]?.status === "running") setStage(slug, x.id, { status: "todo", error: null, note: "the earlier run was cut off, started again" });
      const r = spawnSync(process.execPath, [path.join(AUTO, "studio.mjs"), "next", slug], { cwd: ROOT, stdio: "inherit", env: process.env });
      if (r.status) failure = new Error("a stage failed (see the log above and the dashboard)");
    } else console.log(`${slug}: status ${t.status}, nothing to run`);
  } catch (e) { failure = e; }
  try { if (existsSync(dirOf(slug))) { packProject(slug); uploadOutputs(slug); } } catch (e) { console.log("✗ could not upload the project: " + e.message); failure ||= e; }
  pushState(slug);
  if (failure) throw failure;
}

const [cmd, a, b] = process.argv.slice(2);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  try {
    if (cmd === "sync") await sync();
    else if (cmd === "job") await job(a);
    else if (cmd === "engine") console.log("engine →", engine());
    else if (cmd === "export") { await loadPacket(); exportState(); console.log("state/ written"); }
    else if (cmd === "pull") pull(a);
    else if (cmd === "push") { await loadPacket(); pushBack(a, `claude gate ${a}`); }
    else if (cmd === "start") { // queue + start a video from the PC: start <channel> "<topic>"
      const slug = await addTopic({ channel: a, topic: b }); const q = loadQueue(), t = q.videos.find((x) => x.slug === slug);
      t.status = "active"; saveQueue(q); saveState(loadState(slug)); await loadPacket(); exportState();
      git("add", "-A", "state", "queue.json"); if (git("status", "--porcelain").trim()) { git("commit", "-q", "-m", `start ${slug}`); pushRetry(); }
      gh("/actions/workflows/pipeline.yml/dispatches", { method: "POST", body: { ref: "main", inputs: { slug } } }); console.log(`✓ ${slug}: started in the cloud`); }
    else if (cmd === "approve" || cmd === "reject") await approveCloud(a, b, cmd === "approve", process.argv.slice(5).join(" "));
    else if (cmd === "pc-voice") console.log("voice on the PC:", (await pcVoice(a)).join(", ") || "nothing to do");
    else if (cmd === "pc-renders") await pcRenders(a);
    else if (cmd === "save") packProject(a); // only upload the project files (paid voices made on this PC), start nothing
    else if (cmd === "render") render(a, b || "delivery", process.argv.slice(5));
    else if (cmd === "wait") console.log("✓", await waitRender(a));
    else if (cmd === "preview") console.log(preview(a));
    else if (cmd === "runs") for (const r of gh("/actions/runs?per_page=8").workflow_runs) console.log(`${r.created_at} ${r.name.padEnd(10)} ${r.status} ${r.conclusion || ""} ${r.display_title} ${r.html_url}`);
    else console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 10).join("\n"));
  } catch (e) { console.error("✗", e.message); process.exit(1); }
}
