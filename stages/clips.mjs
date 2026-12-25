// Video clips for one Network Auto video (called by stage "renders"); the work is in clips-core.mjs
import path from "node:path";
import { ROOT, dirOf, chOf, engineFor, spec, readJson, writeJson, curl, topicOf } from "../lib.mjs";
import { addClips, needsClips, queriesOf } from "./clips-core.mjs";
// every channel gets clips (user, 2026-12-26); these three kinds get them in their own way:
//   cartoon: only a few, the drawings stay the look · drama: only empty places (street, rain, house), never a person who is not in the story · sleep: long calm ones
const HOME = { ES: "Mexico", AR: "Dubai", ID: "Indonesia", TR: "Istanbul", EN: "American" };
const dramaQueries = (slug) => { const h = HOME[spec(slug).lang] || HOME.EN, n = (readJson(path.join(dirOf(slug), "research/outline.json"), {}).scenes || []).length || 10;
  return [`${h} city street night`, "rain window night", "suburban homes evening aerial", "candle flame dark", "empty road night", "sunset city skyline", "storm clouds sky", "curtain window light"].map((q, i) => [q, 1 + Math.floor((i * n) / 8)]); };
export const KIND = { E3: { max: 4, maxStock: 4, commons: false }, E5: { max: 5, maxStock: 5, commons: false }, E7: { max: 10, maxStock: 7, len: 30, min: 19 } };
export async function clips(slug, index, log) {
  const dir = dirOf(slug), outline = readJson(path.join(dir, "research/outline.json"), { scenes: [] }), e = engineFor(chOf(slug)).id;
  return addClips({ root: ROOT, dir, queries: e === "E5" ? dramaQueries(slug) : queriesOf(outline.scenes, topicOf(slug)?.topic), index, curl, log, ...KIND[e] });
}
// PC, right before the scene plan: a cloud run searched without the stock keys, or the pictures are older than the clips → add clips now
export async function beforePlan(slug, log = console.log) {
  const dir = dirOf(slug), f = path.join(dir, "footage/index.json"), index = readJson(f, []);
  if (!needsClips(ROOT, dir)) return 0;
  const n = await clips(slug, index, log);
  if (n) { writeJson(f, index); (await import("./renders.mjs")).contactSheets(slug, index); }
  return n;
}
