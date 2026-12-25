// Section music bed timed to vo/plan.json. Tracks: the channel's OWN set (channels/<id>/music.json, 4 Kevin MacLeod CC BY tracks picked by
// music/assign.mjs, never shared), downloaded on first use into music/<id>/<slug>.mp3. Sections from edit.json "music", 4 s crossfades.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { ROOT, chOf, spec, dirOf, readJson, profileOf, curl } from "../lib.mjs";
import { moodSound } from "./moods-core.mjs";
// the music + the sound effects of the story's moods (work/fx-bed.mp3, picked up by scripts/mix-explainer.mjs); a fault in the effects never stops a video
export function musicBed(slug) {
  const bed = plainBed(slug), proj = dirOf(slug), outline = readJson(path.join(proj, "research/outline.json"), {});
  try { const r = moodSound({ proj, plan: readJson(path.join(proj, "vo/plan.json")), edit: readJson(path.join(proj, "edit.json"), {}), chapters: outline.chapters || {}, bed, sleep: spec(slug).e.id === "E7", cartoon: spec(slug).e.id === "E3" }); if (r) console.log(`sound: ${r.cues} effects, ${r.music} music moves`); }
  catch (e) { console.log("· sound effects skipped: " + String(e.message).slice(0, 200)); }
  return bed;
}
export const musicSet = (ch) => readJson(path.join(ROOT, "channels", ch, "music.json"), { tracks: [] }).tracks;
export const musicDir = (ch) => path.join(ROOT, "music", ch);
export const tracksOf = (ch) => musicSet(ch).map((t) => t.slug);
export function fetchTracks(ch) {
  mkdirSync(musicDir(ch), { recursive: true });
  for (const t of musicSet(ch)) {
    const f = path.join(musicDir(ch), t.slug + ".mp3");
    if (existsSync(f) && statSync(f).size > 100000) continue;
    writeFileSync(f, curl("https://incompetech.com/music/royalty-free/mp3-royaltyfree/" + encodeURIComponent(t.file), { binary: true, tries: 4, timeout: 300 }));
  }
}
function plainBed(slug) {
  const ch = chOf(slug), proj = dirOf(slug), plan = readJson(path.join(proj, "vo/plan.json")), edit = readJson(path.join(proj, "edit.json"), {});
  const outline = readJson(path.join(proj, "research/outline.json"), {}), set = tracksOf(ch), dir = musicDir(ch);
  if (set.length) fetchTracks(ch);
  const out = path.join(proj, "work/music-bed.mp3");
  const keys = Object.keys(plan).sort(), start = {}; let acc = 0;
  for (const n of keys) { start[n] = acc; acc += plan[n].sceneSeconds; }
  const total = acc, X = profileOf(ch).music?.crossfade || 4;
  if (!set.length) { // no music yet: silent bed (the mix still works; add tracks to music/<channel>/ and re-run)
    const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", total.toFixed(2), "-c:a", "libmp3lame", "-b:a", "128k", out]);
    if (r.status) throw new Error("music bed: silent bed failed"); return out;
  }
  const def = [[set[0], "01"], ...Object.keys(outline.chapters || {}).sort().map((n, i) => [set[(i + 1) % set.length], n])];
  const S = (edit.music && edit.music.length ? edit.music : def).filter(([trk, n], i, a) => set.includes(trk) && start[n] !== undefined && a.findIndex((x) => x[1] === n) === i).sort((a, b) => start[a[1]] - start[b[1]]);
  if (!S.length || S[0][1] !== keys[0]) S.unshift([S[0]?.[0] || set[0], keys[0]]);
  const ins = [], parts = [];
  S.forEach(([trk, n], i) => {
    const e = i < S.length - 1 ? start[S[i + 1][1]] : total, len = e - start[n] + (i < S.length - 1 ? X : 0);
    ins.push("-stream_loop", "-1", "-i", path.join(dir, `${trk}.mp3`));
    parts.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-2,atrim=0:${len.toFixed(3)},asetpts=PTS-STARTPTS[s${i}]`);
  });
  let chain = "[s0]";
  for (let i = 1; i < S.length; i++) { parts.push(`${chain}[s${i}]acrossfade=d=${X}:c1=tri:c2=tri[x${i}]`); chain = `[x${i}]`; }
  parts.push(`${chain}atrim=0:${total.toFixed(3)},afade=t=out:st=${Math.max(0, total - 6).toFixed(2)}:d=6[out]`);
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...ins, "-filter_complex", parts.join(";"), "-map", "[out]", "-c:a", "libmp3lame", "-b:a", "192k", out], { encoding: "utf8" });
  if (r.status) throw new Error("music bed: " + r.stderr.slice(-800));
  return out;
}
