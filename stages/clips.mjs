// Real VIDEO CLIPS for a video (called by stage "renders"; runs on the PC and in the cloud):
//   1. Wikimedia Commons videos (free licence) found with the scenes' photo searches: footage of the real place or thing
//   2. Pexels + Pixabay stock (keys in the PC's .env; without keys only Commons): filmed clips only, never AI-made ones, tagged STOCK FOOTAGE on screen
// Each clip = 5–10 s without a cut inside, 1920x1080, no sound → footage/vNN-*.mp4 + a still vNN-*.jpg from its middle (contact sheet, thumbnails,
// and the picture for a shot that is longer than the clip) + footage/index.json {kind:"real", clip, dur, stock} + credits.json.
import { existsSync, readFileSync, writeFileSync, rmSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { ROOT, dirOf, chOf, engineFor, readJson, writeJson, curl, wikiApi, topicOf, UA } from "../lib.mjs";

const MAX = 14, MAX_STOCK = 8, LEN = 10, MIN = 5, BUDGET = 12 * 60e3; // clips, stock clips, seconds, seconds, time for the whole search
export const ENGINES_WITH_CLIPS = ["E1", "E2", "E4", "E6", "E8"]; // not the cartoon, drama and sleep channels
const strip = (h) => String(h || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const STOP = new Set("the and for with from into over under about after before this that what when where which near view photo image video footage aerial night interior exterior inside outside historic modern city people".split(" "));
export const keyWords = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !STOP.has(w));
export const shares = (query, text, need = 1) => { const t = " " + keyWords(text).join(" ") + " ", k = [...new Set(keyWords(query))]; return k.length > 0 && k.filter((w) => t.includes(" " + w.replace(/s$/, ""))).length >= Math.min(need, k.length); };
const NOT = /interview|lecture|speech|talk\b|conference|press briefing|webinar|podcast|tutorial|animation|animated|render|simulation|timeline|slideshow|trailer|vertical|logo|explained|how to|evolution\.|minecraft|game/i;

// two stock clips with the same subject words look the same on screen
export const look = (c) => keyWords(c.title).filter((w) => w !== "stock").sort().slice(0, 4).join(" ") || c.ref;

const env = () => { const f = path.join(ROOT, ".env"), e = existsSync(f) ? Object.fromEntries(readFileSync(f, "utf8").split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")])) : {}; return { px: process.env.PEXELS_API_KEY || e.PEXELS_API_KEY, pb: process.env.PIXABAY_API_KEY || e.PIXABAY_API_KEY }; };
const get = async (u, headers = {}) => { const r = await fetch(u, { headers, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${r.status} from ${new URL(u).host}`); return r.json(); }; // the address holds the key: never print it

// all searches first, then ONE question about all files (Wikimedia slows down many small ones)
export function commonsClips(queries, log = () => {}) {
  const from = new Map(), out = []; let slow = 0;
  for (const [query, scene] of queries) {
    let j = {}; try { j = JSON.parse(curl(`https://api.wikimedia.org/core/v1/commons/search/page?q=${encodeURIComponent(query + " filetype:video")}&limit=8`, { tries: 1, timeout: 20 })); } catch (e) { log(`· clip search "${query}": ${e.code || "failed"}`); if (e.code === 429) { if (++slow > 3) break; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30000 * slow); } continue; }
    for (const x of (j.pages || []).map((p) => p.title)) if (/\.(webm|ogv|mpe?g)$/i.test(x) && !NOT.test(x) && !from.has(x)) from.set(x, { query, scene });
  }
  const t = [...from.keys()].slice(0, 50); if (!t.length) return [];
  const w = wikiApi({ action: "query", prop: "videoinfo", viprop: "url|size|extmetadata|derivatives", titles: t.join("|") }), back = Object.fromEntries((w.query.normalized || []).map((x) => [x.to, x.from]));
  for (const p of Object.values(w.query.pages)) {
    const q = from.get(back[p.title] || p.title) || from.get(p.title), v = p.videoinfo?.[0], m = v?.extmetadata || {}, lic = strip(m.LicenseShortName?.value); if (!q || !v || !/CC|public domain|PD|no restrictions/i.test(lic) || /NC|ND/.test(lic)) continue;
    if ((v.width || 0) < 960 || v.width / v.height < 1.3 || (v.duration || 0) < MIN + 1) continue;
    const title = p.title.replace(/^File:/, ""), desc = strip(m.ImageDescription?.value); if (!shares(q.query, `${title} ${desc}`, 2)) continue;
    const d = (v.derivatives || []).filter((x) => /^video/.test(x.type || "") && x.height >= 700 && x.height <= 1080).sort((a, b) => b.height - a.height)[0]; // a ready-made 1080/720p copy: lighter than the original
    out.push({ ...q, ref: `commons:${p.title}`, src: d?.src || v.url, dur: v.duration, title, desc, author: strip(m.Artist?.value).slice(0, 120) || "unknown", license: lic, page: v.descriptionurl, stock: false });
  }
  return out.sort((a, b) => a.scene - b.scene);
}
export const pixabayHit = (h) => { // filmed clips only: the library is full of AI-made "footage"
  if (h.isAiGenerated !== false || h.type !== "film" || h.duration < MIN) return null;
  const f = Object.values(h.videos || {}).filter((x) => x.url && x.width > x.height && x.height >= 720 && x.height <= 1080).sort((a, b) => b.height - a.height)[0]; if (!f) return null;
  return { ref: `pixabay:${h.id}`, src: f.url, dur: h.duration, title: h.heading || h.tags.split(",").slice(0, 4).join(","), desc: `${h.description || ""} ${h.tags}`.trim(), author: `${h.user} / Pixabay`, license: "Stock footage", page: h.pageURL, stock: true };
};
export const pexelsHit = (v) => {
  const f = (v.video_files || []).filter((x) => x.file_type === "video/mp4" && x.width > x.height && x.height >= 720 && x.height <= 1080).sort((a, b) => b.height - a.height)[0]; if (!f || v.duration < MIN) return null;
  const words = decodeURIComponent(String(v.url).split("/").filter(Boolean).pop() || "").replace(/-\d+$/, "").replace(/-/g, " ");
  return /\bai\b|generated|animation/i.test(words) ? null : { ref: `pexels:${v.id}`, src: f.link, dur: v.duration, title: words, desc: words, author: `${v.user?.name || "unknown"} / Pexels`, license: "Stock footage", page: v.url, stock: true };
};
async function stockClips(query, k, log) {
  const out = [], one = async (name, f) => { try { out.push(...(await f()).filter(Boolean)); } catch (e) { log(`· ${name}: ${String(e.message).slice(0, 60)}`); if (/^40[13]/.test(e.message)) k[name] = null; } };
  if (k.px) await one("px", async () => ((await get("https://api.pexels.com/videos/search?" + new URLSearchParams({ query, per_page: "6", orientation: "landscape" }), { Authorization: k.px })).videos || []).map(pexelsHit));
  if (k.pb) await one("pb", async () => ((await get("https://pixabay.com/api/videos/?" + new URLSearchParams({ key: k.pb, q: query.slice(0, 100), per_page: "10", safesearch: "true" }))).hits || []).map(pixabayHit));
  return out.filter((c) => shares(query, `${c.title} ${c.desc}`, 2));
}
const ff = (a, t = 150000) => spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...a], { encoding: "utf8", timeout: t, windowsHide: true, maxBuffer: 1 << 26 });
// longest piece without a hard cut: [from, to]
export function calm(cuts, dur) { const e = [0, ...cuts, dur]; let best = [0, 0]; for (let i = 1; i < e.length; i++) if (e[i] - e[i - 1] > best[1] - best[0]) best = [e[i - 1], e[i]]; return best; }
function makeClip(c, base) {
  const raw = base + ".raw.mp4", take = Math.min(LEN + 5, c.dur), from = Math.max(0, Math.min(c.dur * 0.3, c.dur - take));
  try {
    const cut = (at) => ff(["-user_agent", UA, ...at, "-an", "-vf", "scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,setsar=1,fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", raw]), empty = () => !existsSync(raw) || statSync(raw).size < 50000;
    let a = cut(["-ss", from.toFixed(2), "-t", take.toFixed(2), "-i", c.src]);
    if (a.status === 0 && empty()) a = cut(["-i", c.src, "-ss", Math.min(from, 20).toFixed(2), "-t", take.toFixed(2)]); // many Wikimedia files have no index to jump with: read from the start
    if (a.status !== 0 || empty()) throw new Error("could not be read");
    const s = ff(["-i", raw, "-vf", "blackdetect=d=0.4:pix_th=0.08,select='gt(scene,0.28)',showinfo", "-f", "null", "-"]);
    const len = +(s.stderr.match(/Duration: 00:00:([\d.]+)/)?.[1] || 0), cuts = [...s.stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => +m[1]);
    for (const m of s.stderr.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)) cuts.push(+m[1], +m[2]);
    let [x, y] = calm(cuts.filter((v) => v > 0 && v < len).sort((p, q) => p - q), len); if (cuts.length) { x += 0.15; y -= 0.15; } const d = Math.min(LEN, y - x);
    if (d < MIN) throw new Error("no quiet piece of 5 s");
    const b = ff(["-ss", x.toFixed(2), "-t", d.toFixed(2), "-i", raw, "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-maxrate", "3200k", "-bufsize", "7000k", "-g", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart", base + ".mp4"]);
    const j = ff(["-ss", (d / 2).toFixed(2), "-i", base + ".mp4", "-frames:v", "1", "-q:v", "3", base + ".jpg"]);
    if (b.status !== 0 || j.status !== 0 || !existsSync(base + ".jpg")) throw new Error("could not be cut");
    return +d.toFixed(2);
  } catch (e) { rmSync(base + ".mp4", { force: true }); rmSync(base + ".jpg", { force: true }); throw e; } finally { rmSync(raw, { force: true }); }
}

export async function clips(slug, index, log) {
  const dir = dirOf(slug), foot = path.join(dir, "footage"), mark = path.join(foot, "clips.json"), e = engineFor(chOf(slug)).id;
  if (!ENGINES_WITH_CLIPS.includes(e) || existsSync(mark)) return 0;
  const outline = readJson(path.join(dir, "research/outline.json"), { scenes: [] }), cf = path.join(foot, "credits.json"), credits = readJson(cf, []).filter((c) => !c.clip) /* leftovers of a run that was cut off */, k = env(), t0 = Date.now(), used = new Set(), t = topicOf(slug) || {};
  let n = 0, stock = 0;
  const add = (c, scene, query) => {
    const id = `v${String(n + 1).padStart(2, "0")}`, name = `${id}-${c.title.replace(/\.[^.]+$/, "").replace(/[^\w]+/g, "-").slice(0, 30).toLowerCase()}`; used.add(c.ref); used.add(look(c));
    let dur; try { dur = makeClip(c, path.join(foot, name)); } catch (x) { log(`· clip "${c.title.slice(0, 50)}": ${String(x.message).slice(0, 60)}`); return false; }
    n++; if (c.stock) stock++;
    index.push({ id, file: `${name}.jpg`, clip: `${name}.mp4`, dur, ...(c.stock ? { stock: true } : {}), title: `VIDEO CLIP: ${c.title}`.slice(0, 140), desc: c.desc.slice(0, 240), w: 1920, h: 1080, query, scene, kind: "real" });
    credits.push({ file: `${name}.jpg`, source: c.ref, title: c.title, author: c.author, license: c.license, page: c.page, clip: true });
    writeJson(cf, credits); log(`✓ clip ${id} (${dur} s, ${c.stock ? "stock" : "Commons"}, scene ${scene}): ${c.title.slice(0, 70)}`); return true;
  };
  const Q = []; for (let r = 0; r < 4; r++) for (const s of outline.scenes) if (s.photoQueries?.[r]) Q.push([s.photoQueries[r], s.n]); if (!Q.length && t.topic) Q.push([t.topic, 1]);
  const per = {}, room = (s) => (per[s] || 0) < 2, timeLeft = () => Date.now() - t0 < BUDGET;
  let real = []; try { real = commonsClips(Q.slice(0, 24), log); } catch (x) { log("· Commons clips: " + String(x.message).slice(0, 80)); } // the real thing first
  for (const c of real) { if (n >= MAX || !timeLeft()) break; if (room(c.scene) && add(c, c.scene, c.query)) per[c.scene] = (per[c.scene] || 0) + 1; }
  for (const [q, s] of Q) { if (n >= MAX || stock >= MAX_STOCK || !timeLeft() || !(k.px || k.pb)) break; if ((per[s] || 0) >= 1) continue;
    const c = (await stockClips(q, k, log)).filter((x) => !used.has(x.ref) && !used.has(look(x)));
    for (const x of c.slice(0, 2)) if (add(x, s, q)) { per[s] = (per[s] || 0) + 1; break; } }
  writeJson(mark, { at: new Date().toISOString(), clips: n, stock, stockSearched: !!(k.px || k.pb) });
  log(`video clips: ${n} (${n - stock} from Wikimedia Commons, ${stock} stock) in ${Math.round((Date.now() - t0) / 1000)} s`);
  return n;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) { // by hand / test: node stages/clips.mjs <slug>
  const slug = process.argv[2], f = path.join(dirOf(slug), "footage/index.json"), index = readJson(f, []); await clips(slug, index, console.log); writeFileSync(f, JSON.stringify(index, null, 1));
}
