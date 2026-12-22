// Gives every NEW channel its OWN 4 Kevin MacLeod tracks (CC BY 4.0, incompetech.com) chosen by engine mood, never a track another
// channel uses → channels/<id>/music.json. The files are downloaded on first use (stages/music-bed.mjs) into music/<id>/.
// Catalogue: music/incompetech.json (incompetech.com/music/royalty-free/pieces.json).
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { portfolio } from "../gen-channels.mjs";
const D = import.meta.dirname, ROOT = path.resolve(D, "../../..");
const all = JSON.parse(readFileSync(path.join(D, "incompetech.json"), "utf8"));
const norm = (s) => String(s).toLowerCase().replace(/\.mp3$/, "").replace(/[^a-z0-9]+/g, "");
const used = new Set();
for (const d of readdirSync(path.join(ROOT, "music"), { withFileTypes: true })) if (d.isDirectory()) for (const f of readdirSync(path.join(ROOT, "music", d.name))) used.add(norm(f));
for (const f of readdirSync(path.join(ROOT, "music"))) used.add(norm(f));
for (const d of readdirSync(path.join(ROOT, "music"), { withFileTypes: true })) { const c = path.join(ROOT, "music", d.name, "CREDITS.txt"); if (d.isDirectory() && existsSync(c)) for (const m of readFileSync(c, "utf8").matchAll(/"([^"]+)"/g)) used.add(norm(m[1])); }
const rows = portfolio().filter((r) => r.status === "NEW");
for (const r of rows) { const f = path.join(ROOT, "channels", r.id, "music.json"); if (existsSync(f)) for (const t of JSON.parse(readFileSync(f, "utf8")).tracks) used.add(norm(t.title)); }
const FEEL = { // [main bed, wonder/lift, tension, low/mystery]
  E1: [/Mysterious|Somber/, /Uplifting|Calming|Mystical/, /Suspenseful|Intense|Dark/, /Eerie|Mysterious|Somber/],
  E2: [/Somber|Dark/, /Uplifting|Calming/, /Suspenseful|Intense|Unnerving/, /Eerie|Dark|Somber/],
  E3: [/Bright|Bouncy/, /Grooving|Humorous/, /Driving|Bouncy/, /Relaxed|Bright|Calming/],
  E4: [/Epic/, /Uplifting|Epic/, /Driving|Intense|Action/, /Mysterious|Dark/],
  E5: [/Somber|Calming/, /Uplifting|Relaxed/, /Suspenseful|Unnerving|Dark/, /Mysterious|Somber/],
  E6: [/Grooving|Driving/, /Bright|Uplifting/, /Suspenseful|Intense/, /Mysterious|Relaxed/],
  E7: [/Calming|Relaxed/, /Calming|Mystical/, /Relaxed|Somber/, /Calming|Relaxed/],
  E8: [/Driving/, /Bright|Uplifting/, /Intense|Suspenseful/, /Mysterious|Relaxed/],
};
const ROLE = ["main", "lift", "tension", "low"];
const secs = (l) => { const [h, m, s] = String(l).split(":").map(Number); return h * 3600 + m * 60 + s; };
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
let made = 0;
for (const r of rows) {
  const f = path.join(ROOT, "channels", r.id, "music.json");
  if (existsSync(f) && !process.argv.includes("--force")) continue;
  const e = String(r.engine).slice(0, 2), feels = FEEL[e] || FEEL.E1, min = e === "E7" ? 300 : 150;
  const tracks = [];
  feels.forEach((re, i) => {
    const pool = all.filter((x) => re.test(x.feel || "") && secs(x.length) >= min && !used.has(norm(x.title)) && !/vocal|singing|choir|christmas|holiday|kids|circus|polka|comedy|ren faire|medieval/i.test(`${x.description} ${x.feel} ${x.instruments}`)
      && (e === "E7" ? !/Intense|Aggressive|Action|Driving/.test(x.feel) : true) && (e === "E3" ? true : !/Humorous|Bouncy/.test(x.feel)));
    pool.sort((a, b) => (hash(r.id + a.title) % 1000) - (hash(r.id + b.title) % 1000));
    const x = pool[0]; if (!x) return;
    used.add(norm(x.title));
    tracks.push({ role: ROLE[i], title: x.title, file: x.filename, slug: norm(x.title).slice(0, 40), feel: x.feel, length: x.length });
  });
  writeFileSync(f, JSON.stringify({ license: "Kevin MacLeod (incompetech.com), Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0/)", note: "Used by this channel only. Downloaded on first use into music/" + r.id + "/", tracks }, null, 1) + "\n");
  made++;
}
console.log(`✓ music sets for ${made} channels (4 own tracks each)`);
