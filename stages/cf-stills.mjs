// AI stills through Cloudflare Workers AI (FLUX.2 klein, ~4 s each, free: about 60 a day for the whole network), asked from the online
// dashboard (network-hq worker, POST /api/image). PC only: it needs the dashboard login in projects/network-hq/.env.
// Tried BEFORE Kaggle, whose GPU queue can stand still for a day. Never throws: what it cannot make stays for Kaggle.
import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { ROOT, readJson, writeJson, sleep } from "../lib.mjs";

const HQ = "https://network-hq.shaikhsebt.workers.dev";
async function login() {
  const f = path.join(ROOT, "projects/network-hq/.env");
  const pw = existsSync(f) ? /^DASH_PASSWORD=(.+)$/m.exec(readFileSync(f, "utf8"))?.[1].trim() : null;
  if (!pw) return null;
  const r = await fetch(HQ + "/login", { method: "POST", body: new URLSearchParams({ password: pw }), redirect: "manual", signal: AbortSignal.timeout(30000) });
  const c = (r.headers.get("set-cookie") || "").split(";")[0];
  return c.startsWith("hq=") ? c : null;
}

/** items: [{name, prompt}] (prompt with the style already added) → footage/ai/<name>.png (1536x864). Returns the names made. */
export async function cfStills(dir, items, log) {
  const made = [];
  let cookie = null; try { cookie = await login(); } catch {}
  if (!cookie) return made;
  const creditsFile = path.join(dir, "footage/credits.json"), credits = readJson(creditsFile, []);
  let bad = 0;
  for (const it of items) {
    let r = null, err = "", model = "klein";
    for (let t = 0; t < 3 && !r; t++) {
      model = t === 2 ? "schnell" : "klein";
      try {
        const q = await fetch(HQ + "/api/image", { method: "POST", headers: { cookie, "x-hq": "1", "content-type": "application/json" }, body: JSON.stringify({ prompt: it.prompt, model }), signal: AbortSignal.timeout(120000) });
        if (q.ok) r = Buffer.from(await q.arrayBuffer()); else { err = `${q.status} ${(await q.text()).slice(0, 160)}`; if (q.status === 429) break; }
      } catch (e) { err = String(e.message).slice(0, 160); }
      if (!r) await sleep(3000);
    }
    if (!r) {
      log(`· Cloudflare: ${it.name} not made (${err})`);
      if (/^429/.test(err) || ++bad >= 4) { log("· Cloudflare: free allowance used up or service down, the rest goes to Kaggle"); break; }
      continue;
    }
    const png = path.join(dir, "footage/ai", `${it.name}.png`), tmp = png + ".src";
    writeFileSync(tmp, r);
    const f = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", tmp, "-vf", "scale=1536:864:force_original_aspect_ratio=increase:flags=lanczos,crop=1536:864", "-frames:v", "1", png]);
    rmSync(tmp, { force: true });
    if (f.status !== 0 || !existsSync(png)) { log(`· Cloudflare: ${it.name} came back unreadable`); continue; }
    made.push(it.name);
    const file = `ai/${it.name}.png`, row = { file, source: `ai:${model === "klein" ? "FLUX.2 klein" : "FLUX.1 schnell"} (Cloudflare Workers AI, free)`, prompt: it.prompt, aiGenerated: true }, at = credits.findIndex((c) => c.file === file);
    if (at < 0) credits.push(row); else credits[at] = row;
    writeJson(creditsFile, credits);
  }
  if (made.length) log(`✓ ${made.length} AI stills made on Cloudflare`);
  return made;
}
