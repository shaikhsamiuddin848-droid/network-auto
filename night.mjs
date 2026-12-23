// Overnight runner on the PC (the cloud repo has no AI33 / Kaggle secrets): for every slug in night/list.json
//   approve script → voice (ai33) → AI stills (Kaggle) → push back; the cloud then gets the real photos (~30 min each, but all
//   videos at once) and stops at Claude's scene-plan gate.
//   node projects/network-auto/night.mjs add <slug> "<why the script is OK>"    only after the user allowed Claude to approve
//   node projects/network-auto/night.mjs run [hours=10]                          one runner at a time
// Stops buying voice when fewer than KEEP ai33 credits are left. Failed cloud steps get one automatic retry. Log: night/night.log
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { ROOT, AUTO, loadState, setStage, readJson, writeJson, sleep } from "./lib.mjs";
import { gh, pull, pushBack, loadPacket } from "./cloud.mjs";
import { approve } from "./studio.mjs";
import { credits } from "../../scripts/ai33-tts.mjs";
await loadPacket();

const KEEP = 200000, DIR = path.join(AUTO, "night"), LIST = path.join(DIR, "list.json"), BEAT = path.join(DIR, "alive2.txt");
mkdirSync(DIR, { recursive: true });
const say = (...a) => { const l = `${new Date().toISOString().slice(5, 16)} ${a.join(" ")}`; console.log(l); appendFileSync(path.join(DIR, "night.log"), l + "\n"); };
const [cmd, a, b] = process.argv.slice(2);

if (cmd === "add") {
  const l = readJson(LIST, []);
  if (!l.some((x) => x.slug === a)) { l.push({ slug: a, note: b || "", at: new Date().toISOString() }); writeJson(LIST, l); }
  console.log("✓ on the night list:", a);
} else if (cmd === "run") {
  // one runner: the file holds its pid (a long upload blocks this process, so a time stamp alone would look dead)
  const pid = existsSync(BEAT) ? Number(readFileSync(BEAT, "utf8").split(" ")[1]) : 0;
  let alive = false; try { alive = !!pid && process.kill(pid, 0); } catch {}
  if (alive) { console.log("already running"); process.exit(0); }
  const beat = () => writeFileSync(BEAT, Date.now() + " " + process.pid); beat(); setInterval(beat, 30e3).unref();
  const end = Date.now() + Number(a || 10) * 3600e3, tries = {}, state = {}; // state: voiced | rendering | done | failed
  const node = (args) => new Promise((res) => { let out = ""; const p = spawn(process.execPath, args, { cwd: ROOT }); p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d)); p.on("exit", (code) => res({ code, out })); });
  const stage = (st, id) => st.stages[id]?.status;
  const run = async (id, slug) => { const r = await node([path.join(AUTO, "studio.mjs"), "run", id, slug]); if (r.code) throw new Error(`${id}: ${r.out.trim().slice(-300)}`); };
  const fail = (slug, e) => { tries[slug] = (tries[slug] || 0) + 1; state[slug] = tries[slug] >= 2 ? "failed" : undefined; say("✗", slug, e.message.replace(/\s+/g, " ").slice(0, 300), tries[slug] < 2 ? "(once more)" : "(stopped)"); };
  let rendering = 0;
  const renders = async (slug) => {
    rendering++; state[slug] = "rendering";
    try {
      if (stage(loadState(slug), "renders") !== "done") {
        try { await run("renders", slug); say("✓ AI stills", slug); }
        catch (e) { say("✗ AI stills", slug, e.message.replace(/\s+/g, " ").slice(-250)); if (!tries["ai " + slug]) { tries["ai " + slug] = 1; state[slug] = "voiced"; return; } say("· goes on with real photos only", slug); }
      }
      // photos run in the cloud; the renders stage runs again there after them (finds the stills in footage/ai, only indexes them)
      if (stage(loadState(slug), "photos") !== "done") setStage(slug, "renders", { status: "todo", error: null });
      pushBack(slug, `voice + AI stills ${slug} (PC)`); state[slug] = "done"; say("✓", slug, "→ cloud: photos, then Claude's scene plan");
    } catch (e) { fail(slug, e); } finally { rendering--; }
  };
  const retried = new Set();
  const retryCloud = () => {
    const runs = gh("/actions/runs?per_page=60")?.workflow_runs || [], seen = new Set();
    for (const r of runs.filter((r) => /pipeline/.test(r.path || r.name))) {
      const slug = r.display_title.replace(/^pipeline /, ""); if (seen.has(slug) || !slug.includes("--")) continue; seen.add(slug);
      if (r.conclusion !== "failure" || retried.has(slug) || state[slug] || readJson(LIST, []).some((x) => x.slug === slug)) continue;
      retried.add(slug); gh("/actions/workflows/pipeline.yml/dispatches", { method: "POST", body: { ref: "main", inputs: { slug } } }); say("↻ cloud retry", slug);
    }
  };
  say("night runner started, credits", await credits());
  let nextRetry = 0;
  while (Date.now() < end) {
    if (Date.now() > nextRetry) { nextRetry = Date.now() + 15 * 60e3; try { retryCloud(); } catch (e) { say("· retry check failed", e.message.slice(0, 120)); } }
    const slugs = readJson(LIST, []).map((x) => x.slug);
    const ready = slugs.find((s) => state[s] === "voiced");
    if (ready && rendering < 2) { renders(ready); continue; }
    const s = slugs.find((s) => !state[s]);
    if (s) {
      try {
        let voiced = false; try { voiced = stage(loadState(s), "voice") === "done"; } catch {}
        if (!voiced) pull(s); // never pull over a paid voice that is only on this PC: the cloud copy is older and would mark it as not voiced
        const st = loadState(s);
        if (stage(st, "factcheck") !== "done") throw new Error("script is not fact-checked");
        if (["plan", "draft"].some((x) => stage(st, x) === "done") || (stage(st, "renders") === "done" && stage(st, "voice") === "done")) { state[s] = "done"; continue; }
        if (stage(st, "voice") !== "done") {
          const need = readFileSync(path.join(ROOT, "projects", s.split("--")[0], s, "voiceover-ai.txt"), "utf8").length * 1.25, have = await credits();
          if (have - need < KEEP) { state[s] = "failed"; say("⏸", s, `not voiced: ${have} ai33 credits left, ${KEEP} are kept`); continue; }
        }
        if (stage(st, "approve_script") !== "done") approve(s, "approve_script", true, "approved by Claude with the user's permission (night of 2026-12-23)");
        if (stage(loadState(s), "voice") !== "done") { say("▶ voice", s); await run("voice", s); }
        state[s] = "voiced"; say("✓ voice", s, "credits", await credits());
      } catch (e) { fail(s, e); }
      continue;
    }
    await sleep(20000);
  }
  say("night runner ended");
} else console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 6).join("\n"));
