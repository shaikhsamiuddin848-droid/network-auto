// Stage "voice": the channel's paid ai33 voice (channels/<id>/profile.json "voice") through scripts/explainer.mjs voice
// → vo/sNN.mp3 + .srt + vo/plan.json (cue times). ~1.25 ai33 credits per character.
import { run, logTo, ROOT, dirOf, chOf, spec } from "../lib.mjs";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
export default async function voice(slug) {
  const log = logTo(slug, "voice"), S = spec(slug);
  const envFile = path.join(ROOT, ".env"), free = S.p.voice?.engine === "edge-tts";
  if (free && process.env.NA_CLOUD === "1") throw new Error("this channel's free voice is made on the PC (AI33_API_KEY is missing for the same reason): keep the PC on, the PC worker does it");
  if (!free && !process.env.AI33_API_KEY && !(existsSync(envFile) && /^AI33_API_KEY=\S+/m.test(readFileSync(envFile, "utf8"))))
    throw new Error("AI33_API_KEY is missing: add it on GitHub → network-auto → Settings → Secrets and variables → Actions → New repository secret (name AI33_API_KEY), then press Retry in Network HQ (or run `node projects/network-auto/cloud.mjs pc-voice` on the PC)");
  if (!S.p.voice?.id) throw new Error(`channels/${S.ch}/profile.json has no voice`);
  const chars = readFileSync(path.join(dirOf(slug), "voiceover-ai.txt"), "utf8").length;
  log(`voicing ${chars} characters with ${S.p.voice.name} (${free ? "free voice" : `~${Math.round(chars * 1.25 / 1000)}k ai33 credits`})`);
  run("node", ["scripts/explainer.mjs", "new", `${S.ch}/${slug}`]);
  const out = run("node", ["scripts/explainer.mjs", "voice", `${S.ch}/${slug}`]);
  log(out.slice(-4000));
  const credits = +(out.match(/ai33: (\d+) credits used/) || [, 0])[1];
  const plan = JSON.parse(readFileSync(path.join(dirOf(slug), "vo/plan.json"), "utf8"));
  const secs = Object.values(plan).reduce((a, s) => a + s.sceneSeconds, 0);
  if (secs < S.minutes[0] * 60 * 0.9) log(`⚠ only ${(secs / 60).toFixed(1)} min: the channel minimum is ${S.minutes[0]} min`);
  return { credits, minutes: +(secs / 60).toFixed(1) };
}
