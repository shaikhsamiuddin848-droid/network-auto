// Stage "renders" (Network Auto): the AI stills Claude listed in the script answer (research/outline.json "renders"), in the ENGINE's style
// cut-aways; never real people) → free Kaggle GPU run (scripts/kaggle.mjs images, FLUX) → footage/ai/<name>.png, added to
// footage/index.json as aNN (kind "ai"), then numbered contact sheets of ALL pictures (real cNNN + AI aNN) for the Claude plan gate.
// Needs Kaggle: KAGGLE_USERNAME + KAGGLE_KEY (repo secrets in the cloud; .env / kaggle login on the PC). Without it the stage is
// skipped and the video uses real photos + Buried Atlas graphics only.
import { writeFileSync, existsSync, mkdirSync, readdirSync, rmSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { ROOT, chOf, dirOf, readJson, writeJson, logTo, sleep, run, spec } from "../lib.mjs";
import { cfStills } from "./cf-stills.mjs";
import { clips } from "./clips.mjs";

const font = process.platform === "win32" ? "fontfile='C\\:/Windows/Fonts/arialbd.ttf':" : "";
function kaggleReady() {
  const env = existsSync(path.join(ROOT, ".env")) ? readFileSync(path.join(ROOT, ".env"), "utf8") : "";
  const user = process.env.KAGGLE_USERNAME || /^KAGGLE_USERNAME=\S+/m.test(env);
  const key = process.env.KAGGLE_KEY || process.env.KAGGLE_API_TOKEN || /^KAGGLE_(KEY|API_TOKEN)=\S+/m.test(env) || existsSync(path.join(process.env.HOME || process.env.USERPROFILE || "", ".kaggle/kaggle.json")) || existsSync(path.join(process.env.HOME || process.env.USERPROFILE || "", ".kaggle/access_token")) || existsSync(path.join(process.env.HOME || process.env.USERPROFILE || "", ".kaggle/credentials.json"));
  return !!(user && key);
}

export default async function renders(slug) {
  const dir = dirOf(slug), log = logTo(slug, "renders"), SUFFIX = ", " + spec(slug).e.style;
  const outline = readJson(path.join(dir, "research/outline.json"), {}), want = outline.renders || [];
  const aiDir = path.join(dir, "footage/ai"); mkdirSync(aiDir, { recursive: true });
  const index = readJson(path.join(dir, "footage/index.json"), []);
  const have = new Set(readdirSync(aiDir).filter((f) => f.endsWith(".png")).map((f) => f.slice(0, -4)));
  let todo = want.filter((r) => !have.has(r.name));
  // an earlier run of this video may still wait or work on Kaggle, or be finished: pick it up instead of sending it again
  let queued = false;
  if (todo.length && kaggleReady()) {
    const ks = `${chOf(slug)}/${slug}`, st = run("node", ["scripts/kaggle.mjs", "status", ks, "images"], { allowFail: true }) || "";
    if (/status "\S*(QUEUED|RUNNING)/i.test(st)) { queued = true; log("· already on Kaggle, waiting for that run"); }
    else if (/status "\S*COMPLETE/i.test(st)) {
      log(run("node", ["scripts/kaggle.mjs", "get", ks, "images"], { allowFail: true }).slice(-400));
      const got = new Set(readdirSync(aiDir)); todo = todo.filter((r) => !got.has(`${r.name}.png`));
    }
  }
  // first Cloudflare (seconds, about 60 free a day), Kaggle only for what is left; a few missing ones do not hold a documentary up
  const promptOf = (r) => `${r.prompt.replace(/\s*\|\s*/g, ", ").replace(/,?\s*no text\.?$/i, "")}${SUFFIX}`;
  const viaCloudflare = async () => { const m = new Set(await cfStills(dir, todo.map((r) => ({ name: r.name, prompt: promptOf(r) })), log)); todo = todo.filter((r) => !m.has(r.name)); };
  if (todo.length && process.env.NA_CLOUD !== "1") {
    await viaCloudflare();
    if (todo.length && todo.length <= want.length * 0.15 && spec(slug).e.id !== "E5") { log(`· going on without ${todo.length}: ${todo.map((r) => r.name).join(", ")}`); todo = []; }
  }
  // Kaggle failed twice: a video with real photos goes on without AI stills instead of standing still (a fiction channel cannot)
  const fiction = spec(slug).e.id === "E5", failed = path.join(dir, "work/renders-failed.txt");
  let skipped = null;
  // the free GPUs can stand still for hours: a video with enough real photos waits 3 h in all (counted over restarts), then goes on without the missing stills
  const waitFile = path.join(dir, "work/renders-wait.txt"), real = index.filter((x) => x.kind !== "ai" && x.kind !== "junk").length;
  if (todo.length && !existsSync(waitFile)) { mkdirSync(path.dirname(waitFile), { recursive: true }); writeFileSync(waitFile, new Date().toISOString()); }
  const late = () => !fiction && real >= 60 && Date.now() - (Date.parse(readFileSync(waitFile, "utf8")) || Date.now()) > 3 * 3600e3;
  const goOn = () => { skipped = `no free GPU for 3 h, ${todo.length} AI stills left out`; log(`· ${skipped}: the video goes on with ${real} real photos + graphics`); };
  if (todo.length && !kaggleReady() && process.env.NA_CLOUD === "1" && !existsSync(failed)) throw new Error("KAGGLE login is missing in the cloud: the PC worker (projects/network-hq/pc-worker.mjs) makes the AI stills");
  if (todo.length && !kaggleReady()) { skipped = "no Kaggle login (KAGGLE_USERNAME + KAGGLE_KEY)"; log(`· ${todo.length} AI renders skipped: ${skipped}. The plan uses real photos + graphics only (a fiction channel cannot run without them).`); }
  else if (todo.length && late()) goOn();
  else if (todo.length) try {
    const pf = path.join(dir, "work/renders.txt"); mkdirSync(path.dirname(pf), { recursive: true });
    writeFileSync(pf, todo.map((r) => `${r.name} | ${promptOf(r)}`).join("\n") + "\n");
    const ks = `${chOf(slug)}/${slug}`;
    log(`→ ${todo.length} renders on Kaggle (free GPU, ~100 s each + queue)`);
    // Kaggle runs 2 GPU jobs at a time per account: when both are busy, wait for a free one (up to 9 h)
    for (let w = 0; !queued; w++) {
      if (w && late()) { goOn(); break; }
      let out = "", err = null;
      try { out = run("node", ["scripts/kaggle.mjs", "images", ks, path.relative(ROOT, pf)]); } catch (e) { err = e; out = e.message; }
      if (/maximum batch gpu session|session count/i.test(out)) { if (w >= 108) throw new Error("Kaggle GPUs stayed busy for 9 h"); if (w % 6 === 0) log("· both Kaggle GPUs are busy, waiting"); await sleep(300000); continue; }
      if (err) throw err;
      if (/push error|quota/i.test(out)) throw new Error("Kaggle: " + out.trim().slice(-300));
      log(out.slice(-800)); break;
    }
    const t0 = Date.now();
    let done = !!skipped;
    for (let i = 1; !done; i++) {
      await sleep(120000);
      if (i % 30 === 0) { await viaCloudflare(); if (!todo.length) { done = true; log("· Cloudflare made the rest, not waiting for Kaggle any more"); break; } } // new free allowance every day at 05:00 PKT
      const st = run("node", ["scripts/kaggle.mjs", "status", ks, "images"], { allowFail: true });
      if (/complete/i.test(st)) break;
      if (/status "\S*(ERROR|CANCEL)/i.test(st)) throw new Error("Kaggle run failed: " + st.trim().slice(-400) + " (log: kaggle.com → Code → your notebooks)");
      if (Date.now() - t0 > 4.5 * 3600e3) throw new Error("Kaggle run still not finished after 4.5 h: press Run again later (it picks the finished run up)");
      if (late() && !/status "\S*RUNNING/i.test(st)) { goOn(); done = true; break; }
      log(`· Kaggle: ${st.trim().split("\n").pop().slice(0, 120)} (${Math.round((Date.now() - t0) / 60000)} min)`);
    }
    if (!done) log(run("node", ["scripts/kaggle.mjs", "get", ks, "images"]).slice(-400));
  } catch (e) {
    if (fiction || !existsSync(failed)) { writeFileSync(failed, String(e.message).slice(0, 300)); throw e; }
    skipped = "Kaggle failed twice: " + String(e.message).slice(0, 120); log(`⚠ ${skipped}. The video goes on with real photos + graphics.`);
  }
  // real video clips (Commons + stock); a fault here never stops a video
  try { await clips(slug, index, log); } catch (e) { log(`· video clips skipped: ${String(e.message).slice(0, 160)}`); }
  // index the renders as aNN
  let k = index.filter((x) => x.kind === "ai").length;
  for (const r of want) {
    const file = `${r.name}.png`;
    if (!existsSync(path.join(aiDir, file)) || index.some((x) => x.kind === "ai" && x.file === file)) continue;
    index.push({ id: `a${String(++k).padStart(2, "0")}`, file, title: r.name, desc: r.prompt.slice(0, 200), scene: r.scene, kind: "ai", w: 1536, h: 864 });
  }
  writeJson(path.join(dir, "footage/index.json"), index);
  const sheets = contactSheets(slug, index);
  log(`renders done: ${index.filter((x) => x.kind === "ai").length} AI renders, ${index.filter((x) => x.kind !== "ai").length} real photos · ${sheets} contact sheets`);
  return { ai: index.filter((x) => x.kind === "ai").length, real: index.filter((x) => x.kind !== "ai").length, sheets, skipped, clips: index.filter((x) => x.clip).length };
}

// numbered contact sheets: 20 thumbs (384x216) per sheet, placed with xstack (the tile filter reorders/drops frames)
export function contactSheets(slug, index) {
  const dir = dirOf(slug), cs = path.join(dir, "work/photos"), tdir = path.join(cs, "t");
  rmSync(tdir, { recursive: true, force: true }); mkdirSync(tdir, { recursive: true });
  for (const f of readdirSync(cs).filter((f) => /^contact-\d+\.jpg$/.test(f))) rmSync(path.join(cs, f));
  const list = index.filter((x) => x.kind !== "junk");
  writeJson(path.join(cs, "contact.json"), list.map((x) => x.id)); // the order on the sheets, for the free-AI plan gate
  list.forEach((x, i) => {
    const src = x.kind === "ai" ? path.join(dir, "footage/ai", x.file) : path.join(dir, "footage", x.file);
    spawnSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-vf", `scale=384:216:force_original_aspect_ratio=decrease,pad=384:216:(ow-iw)/2:(oh-ih)/2:color=0x0b0c0e,drawtext=${font}text='${x.id}${x.clip ? " VIDEO" : ""}':x=6:y=6:fontsize=26:fontcolor=${x.kind === "ai" ? "0xc5d36a" : "white"}:box=1:boxcolor=black@0.7`, "-frames:v", "1", path.join(tdir, `t-${String(i + 1).padStart(4, "0")}.jpg`)]);
  });
  const layout = Array.from({ length: 20 }, (_, i) => `${(i % 5) * 384}_${Math.floor(i / 5) * 216}`).join("|");
  let k = 0;
  for (; k * 20 < list.length; k++) {
    const ins = [];
    for (let i = 0; i < 20; i++) { // a picture ffmpeg could not read becomes an empty tile (one bad file must not drop the whole sheet)
      const n = k * 20 + i + 1, th = path.join(tdir, `t-${String(n).padStart(4, "0")}.jpg`);
      if (n <= list.length && existsSync(th)) ins.push("-i", th); else ins.push("-f", "lavfi", "-i", "color=c=0x0b0c0e:s=384x216");
    }
    spawnSync("ffmpeg", ["-v", "error", "-y", ...ins, "-filter_complex", `xstack=inputs=20:layout=${layout}`, "-frames:v", "1", path.join(cs, `contact-${k + 1}.jpg`)]);
  }
  return k;
}
