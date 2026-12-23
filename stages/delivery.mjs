// Stage "delivery": full-quality render of every scene.
//   cloud/config.json renderIn "cloud" → bundle to the GitHub release na-<slug>, one job per scene + mix (render.yml), final mp4 + srt
//   downloaded into output/<channel>/ (also marks "mix" done) · renderIn "pc" → here (the PC must not sleep)
import { ROOT, AUTO, run, bash, logTo, dirOf, readJson, setStage, chOf } from "../lib.mjs";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { buildScenes } from "../build-scenes.mjs";
export default async function delivery(slug) {
  const log = logTo(slug, "delivery");
  log(buildScenes(slug).summary); // scenes again from edit.json: the final always has the newest graphics kit
  const cfg = readJson(path.join(AUTO, "cloud/config.json"), {});
  if (cfg.renderIn === "cloud") {
    const { render, waitRender } = await import("../cloud.mjs");
    const { musicBed } = await import("./music-bed.mjs");
    musicBed(slug);
    render(slug, "delivery");
    log("cloud render started; waiting (usually 40–80 min for 25+ min of video)…");
    const url = await waitRender(slug);
    log("cloud render done: " + url);
    if (!existsSync(path.join(ROOT, "output", chOf(slug), `${slug}.mp4`))) throw new Error("final mp4 was not downloaded");
    setStage(slug, "mix", { status: "done", note: "mixed in the cloud (-14 LUFS, no watermark)", result: { file: `output/<channel>/${slug}.mp4` } });
    return { where: "cloud", run: url };
  }
  log(run(bash, [path.join(ROOT, "scripts/render-scenes.sh"), `${chOf(slug)}/${slug}`, "delivery"]).slice(-3000));
  const dir = path.join(dirOf(slug), "work/delivery");
  const scenes = readdirSync(path.join(ROOT, "graphics/compositions", slug)).filter((f) => /^scene-\d\d\.html$/.test(f)).map((f) => f.slice(6, 8));
  const missing = scenes.filter((n) => !existsSync(path.join(dir, `scene-${n}.mp4`)));
  if (missing.length) throw new Error(`scene(s) ${missing.join(" ")} did not render; run delivery again`);
  return { where: "pc", scenes: scenes.length };
}
