// ai33 (ElevenLabs) voice catalog per language → voices/catalog.json (narration-type voices only). Key: AI33_API_KEY in the root .env (sent via stdin, never printed).
//   node projects/network-auto/voices/catalog.mjs [en ur hi ...]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
const ROOT = path.resolve(import.meta.dirname, "../../..");
const KEY = (readFileSync(path.join(ROOT, ".env"), "utf8").match(/^AI33_API_KEY=(.+)$/m) || [])[1]?.trim();
const out = path.join(import.meta.dirname, "catalog.json");
const cat = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};
const SKIPUSE = /characters_animation|advertisement/;
const langs = process.argv.slice(2).length ? process.argv.slice(2) : ["en", "ur", "hi", "ar", "es", "de", "pt", "id", "tr", "bn", "fr"];
for (const l of langs) {
  const all = [];
  for (const uc of ["narrative_story", "informative_educational", ""]) for (let p = 1; p <= (uc ? 3 : 4); p++) {
    const r = spawnSync("curl", ["-s", "-m", "90", "-H", "@-", `https://api.ai33.pro/v3/voices?provider=elevenlabs&language=${l}${uc ? "&use_cases=" + uc : ""}&page_size=100&page=${p}`], { input: `xi-api-key: ${KEY}\n`, maxBuffer: 1 << 26 });
    let j; try { j = JSON.parse(r.stdout.toString()); } catch { break; }
    for (const v of j.data || []) if (v.language === l && !SKIPUSE.test((v.use_cases || []).join(" ")) && !all.some((x) => x.id === v.voice_id)) all.push({ id: v.voice_id, name: v.name, gender: v.gender, age: v.age, locale: v.locale, accent: v.accent, use: (v.use_cases || []).join("/"), preview: v.preview_url });
    if (!j.pagination?.has_more) break;
  }
  cat[l] = all;
  console.log(l, all.length);
}
writeFileSync(out, JSON.stringify(cat, null, 1));
