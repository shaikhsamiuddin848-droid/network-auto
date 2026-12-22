// Stage "mix": music bed + voice, -14 LUFS, captions → output/<channel>/<slug>.mp4 + .srt (PC render only; the cloud render mixes in render.yml)
import { run, logTo, dirOf, rel, chOf } from "../lib.mjs";
import { musicBed } from "./music-bed.mjs";
import path from "node:path";
export default async function mix(slug) {
  const log = logTo(slug, "mix"), ch = chOf(slug);
  const bed = musicBed(slug);
  const out = run("node", ["scripts/mix-explainer.mjs", `${ch}/${slug}`, rel(path.join(dirOf(slug), "work/delivery")), "--no-watermark", "--music", rel(bed), "--out", `output/${ch}/${slug}.mp4`]);
  log(out.slice(-3000));
  return { lufs: +(out.match(/(-?\d+(\.\d+)?) LUFS/) || [, NaN])[1], file: `output/${ch}/${slug}.mp4` };
}
