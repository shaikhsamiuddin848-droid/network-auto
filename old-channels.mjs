// The 10 OLD channels in the shared Start pipeline. Writes channels/<id>/auto-profile.json (read ONLY by the Start pipeline, for slugs
// <channel>--<topic>) + channels/<id>/music.json. The hand-made profile.json / rules.md / kits stay untouched: videos made by hand keep
// using them. Colours, fonts and voice are the channel's own. Run again after changing profile.json: node projects/network-auto/old-channels.mjs
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { portfolio, WRITE } from "./gen-channels.mjs";
import { parseSig } from "./looks.mjs";
import { engineOf } from "./engines.mjs";
const ROOT = path.resolve(import.meta.dirname, "../.."), J = (f) => JSON.parse(readFileSync(f, "utf8"));
const norm = (s) => String(s).toLowerCase().replace(/\.mp3$/, "").replace(/[^a-z0-9]+/g, "");
// engine · minutes · wpm (measured on the finished videos of the channel) · colours [bg, surface, text, muted, accent, accent2] · fonts [title, text, data] · chapter word/style · signature · format name/spine · angle
const O = {
  "last-light": { e: "E2", min: [16, 20], wpm: 155, c: ["#0a1218", "#14232c", "#dcecf2", "#8a96a0", "#ff7a2f", "#62b3c4"], f: ["Anton", "Cormorant Garamond", "Anton"], ch: ["CHAPTER", "rules"],
    sig: "counter:DAYS|MILES; dateline:DAY; card:THE CREW", name: "LINEAR FILM", spine: "one ordeal told in order like a film, carried by one clear number (days, miles, people); cold, calm, close to the survivors" },
  "dernier-souffle": { e: "E2", min: [16, 20], wpm: 175, c: ["#0b1620", "#1a2a33", "#efe6d8", "#7f8e95", "#e63a2e", "#a9b8bf"], f: ["Archivo Black", "EB Garamond", "Archivo Black"], ch: ["CHAPITRE", "rules"],
    sig: "counter:JOURS|KILOMÈTRES; checklist:LES DÉCISIONS; card:L'ÉQUIPAGE", name: "LES DÉCISIONS", spine: "a countdown of the survivor's decisions: each chapter is one choice, what it cost and what it saved" },
  "decoded-planet": { e: "E1", min: [12, 18], wpm: 153, c: ["#0b0f14", "#18212b", "#f1efe9", "#93a0ad", "#e63946", "#ffb703"], f: ["Oswald", "Inter", "IBM Plex Mono"], ch: ["PART", "bar"],
    sig: "card:THE FACTS; bars:BY THE NUMBERS; timeline:HOW WE GOT HERE", name: "DECODED", spine: "one big world story decoded: the newest fact, why the place matters, how we got here, what it means for an American viewer, two or three paths ahead" },
  "mega-machines": { e: "E4", min: [13, 16], wpm: 164, c: ["#0b1726", "#16283d", "#f5efe4", "#b9a98a", "#f7d98f", "#c98a2e"], f: ["Unbounded", "Manrope", "Manrope"], ch: ["", "rules"],
    sig: "num:SIZE", name: "INSIDE THE MACHINE", spine: "a second-person walk through the machine: size, power, signature technology, a day of the crew, hidden spaces, problems and cost; numbers are spoken, hardly any text on screen" },
  "impact-desk": { e: "E2", min: [12, 18], wpm: 150, c: ["#ece6d8", "#fbf8f1", "#1b1d21", "#6b665c", "#e8590c", "#4f9bf0"], f: ["Saira Stencil One", "Courier Prime", "Space Mono"], ch: ["FILE", "stamp"],
    sig: "timeline:SEQUENCE OF EVENTS; checklist:REPORT FINDINGS; stamp:CONFIRMED|RULED OUT", name: "CASE FILE", spine: "an engineering investigation file: what happened second by second, how the thing should have worked, where it failed, what the official report found and what changed afterwards" },
  "sketchy-money": { e: "E3", min: [12, 16], wpm: 145, c: ["#f4ecd8", "#fffaf0", "#231d1a", "#7a6c5d", "#e4a92a", "#c8102e"], f: ["Permanent Marker", "Patrick Hand", "Special Elite"], ch: ["PART", "tab"],
    sig: "counter:MONEY; stamp:CONFIRMED|NOT PROVEN; versus:WHAT THEY SAID|WHAT HAPPENED", name: "SKETCHBOOK", spine: "a money story explained simply with a dry smile: hook, background, the twist, the timeline, why it matters, and at the end what is confirmed and what is not proven" },
  "real-vice": { e: "E6", min: [12, 15], wpm: 167, c: ["#140a24", "#26123f", "#fff4e8", "#b79fcf", "#ff2e88", "#00e5d4"], f: ["Bungee", "Space Grotesk", "VT323"], ch: ["DISTRICT", "plate"],
    sig: "versus:GAME|REAL FLORIDA; checklist:WHAT WE KNOW; stamp:CONFIRMED|RUMOR", name: "REAL FLORIDA", spine: "each part puts one confirmed fact about GTA 6 next to the real Florida, the older games or real-world systems behind it, and ends with what it means when you play" },
  "bell-to-bell": { e: "E1", min: [15, 20], wpm: 143, c: ["#0a0f1c", "#14264a", "#f5f3ee", "#9aa6bd", "#f2b632", "#e3262f"], f: ["Big Shoulders Display", "Barlow", "Barlow Condensed"], ch: ["ROUND", "box"],
    sig: "versus:RED CORNER|BLUE CORNER; card:RECORD; bars:PUNCHES|KNOCKOUTS", name: "ROUNDS", spine: "the story is told in rounds: each round is one opponent or one career stage: who he was, what was said, the fight, the finish, the aftermath" },
  "rishtay": { e: "E5", min: [10, 15], wpm: 145, c: ["#140a0c", "#3a0f19", "#f5ead6", "#c2a98a", "#d4a24c", "#46b08a"], f: ["Noto Nastaliq Urdu", "Noto Nastaliq Urdu", "Noto Nastaliq Urdu"], ch: ["منظر", "frame"],
    sig: "stamp:راز", name: "HAVELI", spine: "a calm family storyteller (dastango) tells what happened in one house; every episode turns on one secret and stops at a cliffhanger" },
  "closed-doors": { e: "E5", min: [10, 15], wpm: 128, c: ["#0d1424", "#1b2540", "#eef0f4", "#8c96aa", "#e8a4a8", "#e0a050"], f: ["Playfair Display", "Inter", "Inter"], ch: ["SCENE", "rules"],
    sig: "stamp:SECRET", name: "BEHIND THE DOOR", spine: "a close, slightly ominous narrator opens one door after another in a modern South Asian family; every episode ends on a door that should have stayed closed" },
};
const LANG = { "closed-doors": "simple, emotional English for non-native viewers, short sentences; desi words (Ammi, Abbu, beta, nikah, dupatta) only where natural and clear; no exact measurements; one narrator tells everything, never [speaker] tags",
  "rishtay": "everyday Pakistani Urdu in Urdu script as spoken at home (never Roman Urdu), no heavy Persian or Arabic words, no Hindi-only words; short, punchy dialogue inside the narration; no exact measurements; one narrator tells everything, never [speaker] tags" };
const EXTRA = { "sketchy-money": " This is not financial advice; claims that are not proven are marked as reported or alleged.", "real-vice": " Real Vice is a fan channel, not affiliated with Rockstar Games or Take-Two Interactive.",
  "impact-desk": " Educational reconstruction based on official reports; diagrams are illustrations, not to scale.", "decoded-planet": "", "bell-to-bell": "" };
// what the hand-made rules need on top of the shared engine (added to the angle, so every AI step reads it)
const LIMITS = { "real-vice": "No leaks or datamined material; rumours are called rumours. AI stills never show a GTA character, a Rockstar design or logo: only generic Florida places, cars and streets",
  "bell-to-bell": "Boxing records, dates and rounds only from the sources; AI stills never show a real fighter: only empty rings, gloves, gyms, crowds from behind",
  "impact-desk": "Causes are possible until an official report says so; nobody is blamed before an official finding; no graphic detail", "sketchy-money": "Anything unproven is reportedly or allegedly; real people are never drawn",
  "decoded-planet": "Every claim of a government, army or group is attributed" };

// topics that already have a hand-made video or project: no Start button for them on the dashboard
const MADE = { "last-light": ["Shackleton's Endurance", "Hugh Glass", "Juliane Koepcke"], "dernier-souffle": ["Shackleton's Endurance"], "decoded-planet": ["Qeshm", "The Taiwan Strait explained", "Why Greenland matters", "Aircraft carriers: America"],
  "mega-machines": ["The USS Gerald R. Ford"], "impact-desk": ["PES refinery"], "sketchy-money": ["Nvidia after Jensen", "The AI bubble", "Anthropic's IPO", "Banco Master", "Enron"], "real-vice": ["GTA 6: everything to know", "The real Florida behind GTA 6"],
  "bell-to-bell": ["Cocky fighters humbled by Naoya Inoue"], "rishtay": ["Doosri Biwi"] };

const cat = J(path.join(import.meta.dirname, "music/incompetech.json")), used = new Set();
for (const d of readdirSync(path.join(ROOT, "channels"))) { const f = path.join(ROOT, "channels", d, "music.json"); if (existsSync(f) && !O[d]) for (const t of J(f).tracks) used.add(norm(t.title)); }
for (const d of readdirSync(path.join(ROOT, "music"), { withFileTypes: true })) {
  if (!d.isDirectory()) { used.add(norm(d.name)); continue; }
  for (const f of readdirSync(path.join(ROOT, "music", d.name))) used.add(norm(f));
  const c = path.join(ROOT, "music", d.name, "CREDITS.txt"); if (existsSync(c)) for (const m of readFileSync(c, "utf8").matchAll(/"([^"]+)"/g)) used.add(norm(m[1]));
}
const given = new Set(); // tracks an earlier channel of this list already has
const FEEL = { E1: /Mysterious|Suspenseful|Intense/, E2: /Somber|Dark|Suspenseful/, E3: /Bright|Grooving|Relaxed/, E5: /Somber|Suspenseful|Mysterious/ };
const secs = (l) => String(l).split(":").reduce((a, x) => a * 60 + +x, 0);
function music(id, e) {
  const own = [], cr = path.join(ROOT, "music", id, "CREDITS.txt"), names = existsSync(cr) ? [...readFileSync(cr, "utf8").matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [];
  names.push(...({ "impact-desk": ["Investigations"], "decoded-planet": ["Spy Glass"], "sketchy-money": ["Lightless Dawn"] }[id] || []));
  if (existsSync(path.join(ROOT, "music", id))) names.push(...readdirSync(path.join(ROOT, "music", id)).filter((f) => f.endsWith(".mp3")));
  for (const n of names) { const x = cat.find((t) => norm(t.title) === norm(n)); if (x && !own.includes(x) && !given.has(x)) own.push(x); }
  const list = own.slice(0, 6);
  for (const x of cat.filter((x) => (FEEL[e] || FEEL.E1).test(x.feel || "") && secs(x.length) >= 150 && !/vocal|singing|choir|christmas|holiday|kids|circus|polka|comedy|medieval/i.test(`${x.description} ${x.feel} ${x.instruments}`))) {
    if (list.length >= 4) break;
    if (used.has(norm(x.title)) || /Humorous|Bouncy|Action/.test(x.feel)) continue;
    used.add(norm(x.title)); list.push(x);
  }
  list.forEach((x) => given.add(x));
  const role = ["main", "lift", "tension", "low"];
  return { license: "Kevin MacLeod (incompetech.com), Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0/)", note: `Used by this channel only. For the Start pipeline; downloaded into music/${id}/`,
    tracks: list.map((x, i) => ({ role: role[i] || "extra", title: x.title, file: x.filename, slug: norm(x.title).slice(0, 40), feel: x.feel, length: x.length })) };
}

for (const r of portfolio().filter((r) => O[r.id])) {
  const o = O[r.id], dir = path.join(ROOT, "channels", r.id), old = J(path.join(dir, "profile.json")), e = engineOf(o.e), W = WRITE[r.language], [bg, surface, text, muted, accent, accent2] = o.c;
  const words = [Math.round(o.min[0] * o.wpm * 0.92), Math.round(o.min[1] * o.wpm * 1.02)], v = old.voice, voice = v.id ? v : { ...v, ...v.narrator };
  const p = {
    id: r.id, displayName: old.displayName.replace(/ \(.*$/, ""), generatedBy: "projects/network-auto/old-channels.mjs", generated: new Date().toISOString().slice(0, 10),
    note: "Only for the Start pipeline (slugs <channel>--<topic>). Hand-made videos use profile.json.",
    handle: old.handle || null, made: MADE[r.id] || [], portfolioNo: +r.no, wave: r.wave, engine: e.id + " " + e.name, lang: r.language, language: `${W.name} — ${LANG[r.id] || W.rules}`, audience: old.audience || W.audience,
    niche: r.niche, angle: r.angle + (LIMITS[r.id] ? `. ${LIMITS[r.id]}` : ""), type: r.type, style: old.style, description: old.description,
    minMinutes: o.min[0], targetMinutes: o.min, script: { wordsRange: words, wordsTarget: Math.round((words[0] + words[1]) / 2), scenes: e.scenes, renders: e.renders, rules: "rules.md", topics: "topics.md" },
    voice: { engine: voice.engine, id: voice.id, name: voice.name || voice.id, speed: voice.speed || 1, ...(voice.rate ? { rate: voice.rate } : {}), wpm: o.wpm, note: "the channel's own voice from profile.json" },
    music: { folder: `music/${r.id}`, dbUnderVoice: old.music?.dbUnderVoice ?? -20, crossfade: 4 }, loudnessLUFS: -14,
    format: { name: o.name, spine: o.spine, chapterWord: o.ch[0], chapterStyle: o.ch[1], signature: parseSig(o.sig), endLine: { FR: "ABONNEZ-VOUS", UR: "سبسکرائب کریں" }[r.language] || "SUBSCRIBE", reconLabel: e.id === "E3" || e.id === "E5" ? "" : r.language === "FR" ? "RECONSTITUTION IA" : "AI RECONSTRUCTION" },
    look: { shotSeconds: e.shot, realMin: e.realMin, feel: o.spine },
    thumbnail: `one big focal picture, 2–4 words in ${o.f[0]} (${text} with one word in ${accent}), the channel's own colours; no arrows, red circles, real faces made by AI, logos or fake news bars.`,
    titleFormula: "honest curiosity, ≤ 60 characters, never SHOCKING / BREAKING / ALL CAPS / emoji",
    projectsDir: `projects/${r.id}`, outputDir: `output/${r.id}`,
    publish: { tags: old.publish?.tags || [r.channel], hashtags: old.publish?.hashtags || ["#" + r.channel.replace(/[^\p{L}\p{N}]+/gu, "")], footer: `${r.channel}: ${r.angle}.${EXTRA[r.id] || ""}`, chapters: true, sources: true,
      disclaimer: e.id === "E5" ? old.publish.disclaimer : r.language === "FR" ? "Certaines images sont des reconstitutions générées par IA, signalées à l'écran ; aucune personne réelle n'est générée par IA. Les faits viennent des sources ci-dessous." : "AI images in this video are reconstructions, tagged on screen; no real person is AI-generated. Every fact comes from the sources listed below." },
    brand: { colors: { bg, surface, text, muted, accent, accent2 }, fonts: { title: o.f[0], text: o.f[1], data: o.f[2] }, mark: old.displayName.replace(/ \(.*$/, "") },
  };
  writeFileSync(path.join(dir, "auto-profile.json"), JSON.stringify(p, null, 2) + "\n");
  const m = music(r.id, o.e); writeFileSync(path.join(dir, "music.json"), JSON.stringify(m, null, 1) + "\n");
  console.log(`✓ ${r.id.padEnd(16)} ${p.engine.padEnd(20)} ${p.voice.engine} ${p.voice.name.slice(0, 30).padEnd(30)} ${m.tracks.map((t) => t.title).join(" · ")}`);
}
