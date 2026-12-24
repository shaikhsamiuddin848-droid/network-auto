// Writes channels/<id>/profile.json + rules.md for every NEW channel in channels/portfolio.csv that does not have them yet
// (never overwrites a hand-made file; --force rewrites only files this script made, marked "generatedBy").
// Sources: the portfolio row (niche, angle, language, length, format, engine), looks.mjs (palette, fonts, chapter card, signature),
// engines.mjs (pace, length, structure), voices/assign.json (the voice picked per channel, see voices/assign.mjs).
//   node projects/network-auto/gen-channels.mjs [--force] [id ...]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { LOOKS, parseSig } from "./looks.mjs";
import { engineOf } from "./engines.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const GEN = "projects/network-auto/gen-channels.mjs";
export const slugify = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function portfolio() {
  const t = readFileSync(path.join(ROOT, "channels/portfolio.csv"), "utf8").trim().split(/\r?\n/);
  const parse = (l) => { const r = []; let c = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === "," && !q) { r.push(c); c = ""; } else c += ch; } r.push(c); return r; };
  const h = parse(t[0]).map((x) => x.split(" (")[0].trim());
  return t.slice(1).map((l) => Object.fromEntries(parse(l).map((v, i) => [h[i], v.trim()]))).map((r) => ({ ...r, id: slugify(r.channel) }));
}

// language → writing rules for the script (Claude writes in this language; a native reviewer is still advised before launch)
export const WRITE = {
  EN: { name: "English", rules: "American English spelling; miles/feet first with metric after; numbers written the way they are read aloud.", audience: "United States first, English-speaking worldwide second" },
  UR: { name: "Urdu", rules: "Urdu in Urdu script (never Roman Urdu), simple spoken Pakistani Urdu (not heavy Persian/Arabic vocabulary); common English words (crash, report, engine) may stay in English in Urdu script; numbers in words or digits as they are spoken; dates like ۱۹۴۷ or 1947 read naturally; kilometres and metres.", audience: "Pakistan first, Urdu speakers worldwide (UK, Gulf, India) second" },
  HI: { name: "Hindi", rules: "Hindi in Devanagari, everyday spoken Hindustani (not Sanskritised); common English words may stay; kilometres and metres; rupee amounts in lakh/crore.", audience: "India first, Hindi speakers worldwide second" },
  AR: { name: "Arabic", rules: "Modern Standard Arabic (فصحى) kept simple and spoken-sounding; kilometres and metres; Hijri dates only next to Gregorian ones.", audience: "Egypt, Saudi Arabia, the Gulf and the whole Arab world" },
  ES: { name: "Spanish", rules: "neutral Latin-American Spanish (understood in Mexico, Colombia, Argentina and Spain); kilometres and metres; numbers as they are read aloud.", audience: "Mexico + Latin America first, Spain second, US Hispanics third" },
  DE: { name: "German", rules: "standard German (Hochdeutsch), clear sentences; kilometres and metres; numbers as they are read aloud.", audience: "Germany, Austria, Switzerland" },
  FR: { name: "French", rules: "standard French (France), clear spoken style; kilometres and metres.", audience: "France, Belgium, Switzerland, Québec, francophone Africa" },
  ID: { name: "Indonesian", rules: "Bahasa Indonesia, natural spoken style (not overly formal); kilometres and metres; rupiah amounts as spoken.", audience: "Indonesia first, Malaysia second" },
  "PT-BR": { name: "Brazilian Portuguese", rules: "Brazilian Portuguese (not European), natural spoken style; kilometres and metres; reais as spoken.", audience: "Brazil first, Portuguese speakers second" },
  TR: { name: "Turkish", rules: "standard Istanbul Turkish, natural spoken style; kilometres and metres.", audience: "Turkey first, Turkish speakers in Europe second" },
  BN: { name: "Bengali", rules: "standard Bengali (Bangla) in Bengali script, natural spoken style; kilometres and metres; taka amounts as spoken.", audience: "Bangladesh first, West Bengal (India) second" },
};
// channels whose public is not the language's usual one
const AUDIENCE = { "boundary-line": "cricket fans in the UK, Australia, South Asia, South Africa and the Caribbean first, American newcomers second", "crescent-cities": "English-speaking viewers worldwide who like history and travel (US, UK, Gulf, South and Southeast Asia)" };
const MIN = (s) => { const r = String(s).match(/(\d+)\s*-\s*(\d+)/); return r ? [+r[1], +r[2]] : null; };

export function profileFor(r, voice) {
  const look = LOOKS[r.id]; if (!look) throw new Error(`no look for ${r.id} in looks.mjs`);
  const [bg, surf, text, muted, acc, acc2, ft, fx, fm, chWord, chStyle, sig] = look;
  const e = engineOf(r.engine), W = WRITE[r.language] || WRITE.EN;
  const fmtName = r.format.split(":")[0].trim(), fmtSpine = r.format.slice(r.format.indexOf(":") + 1).trim();
  const range = MIN(r.length_min) || e.minutes, wpm = voice?.wpm || e.wpm;
  const words = e.id === "E7" ? [Math.round(range[0] * wpm * 0.9), Math.round(range[1] * wpm)] : [Math.round(range[0] * wpm * 0.92), Math.round(range[1] * wpm * 1.02)];
  const trend = /TREND/i.test(r.type);
  return {
    id: r.id, displayName: r.channel, generatedBy: GEN, generated: new Date().toISOString().slice(0, 10),
    handle: "(not created yet: the user creates the YouTube channel and tells Claude the handle)",
    portfolioNo: +r.no, wave: r.wave, engine: r.engine, lang: r.language, language: `${W.name} — ${W.rules}`, audience: AUDIENCE[r.id] || W.audience,
    niche: r.niche, angle: r.angle, type: r.type, style: e.id === "E3" ? "cartoon" : "footage",
    description: `${r.channel}: ${r.angle}. Faceless, voiceover only (no AI avatar or presenter). Format "${fmtName}": ${fmtSpine}.`,
    minMinutes: range[0], targetMinutes: range,
    script: { wordsRange: words, wordsTarget: Math.round((words[0] + words[1]) / 2), scenes: e.scenes, renders: e.renders, rules: "rules.md", topics: "topics.md" },
    voice: voice ? { engine: "ai33", id: voice.id, name: voice.name, speed: voice.speed || (e.id === "E7" ? 0.88 : 1), wpm, note: `Picked ${voice.picked || ""} by projects/network-auto/voices/assign.mjs from the ai33 ${W.name} catalog; used by this channel only. Test lines: projects/network-auto/voices/test/` } : null,
    music: { folder: `music/${r.id}`, dbUnderVoice: e.id === "E7" ? -16 : e.id === "E4" ? -17 : -20, crossfade: 4, moods: musicMoods(e.id, trend), note: "Own set in music/<id>/ (CC BY Kevin MacLeod tracks, credited); until it exists the engine pool music/network/<engine>/ is used. Never another channel's tracks." },
    loudnessLUFS: -14,
    format: { name: fmtName, spine: fmtSpine, chapterWord: chWord, chapterStyle: chStyle, signature: parseSig(sig), endLine: { EN: "SUBSCRIBE", ES: "SUSCRÍBETE", "PT-BR": "INSCREVA-SE", DE: "ABONNIEREN", FR: "ABONNEZ-VOUS", TR: "ABONE OL", ID: "SUBSCRIBE", UR: "سبسکرائب کریں", AR: "اشترك", HI: "सब्सक्राइब करें", BN: "সাবস্ক্রাইব করুন" }[r.language] || "SUBSCRIBE", reconLabel: e.id === "E3" || e.id === "E5" ? "" : { EN: "AI RECONSTRUCTION", ES: "RECONSTRUCCIÓN IA", "PT-BR": "RECONSTRUÇÃO IA", DE: "KI-REKONSTRUKTION", FR: "RECONSTITUTION IA", TR: "YAPAY ZEKÂ CANLANDIRMA", ID: "REKONSTRUKSI AI", UR: "AI RECONSTRUCTION", AR: "إعادة بناء بالذكاء الاصطناعي", HI: "AI पुनर्निर्माण", BN: "এআই পুনর্গঠন" }[r.language] || "AI RECONSTRUCTION" },
    look: { shotSeconds: e.shot, realMin: e.realMin, feel: fmtSpine },
    thumbnail: `one big focal picture, 2–4 words in ${ft} (${text} with one word in ${acc}), the channel's own colours; no arrows, red circles, real faces made by AI, logos or fake news bars.`,
    titleFormula: trend ? "clear news headline with the key fact, ≤ 60 characters, no clickbait words, no ALL CAPS" : "honest curiosity, ≤ 60 characters, never SHOCKING / BREAKING / ALL CAPS / emoji",
    projectsDir: `projects/${r.id}`, outputDir: `output/${r.id}`,
    publish: { tags: [r.channel], hashtags: ["#" + r.channel.replace(/[^\p{L}\p{N}]+/gu, "")], footer: `${r.channel}: ${r.angle}.`, chapters: true, sources: true,
      disclaimer: e.id === "E5" ? "A fictional story. All characters are AI-generated and fictional; any resemblance to real people is coincidence." : "AI images in this video are reconstructions, tagged on screen; no real person is AI-generated. Every fact comes from the sources listed below." },
    brand: { colors: { bg, surface: surf, text, muted, accent: acc, accent2: acc2 }, fonts: { title: ft, text: fx, data: fm }, mark: r.channel, kit: "graphics/assets/network/nw.js (themed by this profile)" },
  };
}
function musicMoods(e, trend) {
  return { E1: ["ambient wonder", "low mystery", "slow cinematic"], E2: ["tension", "cold ambient", "hope"], E3: ["playful", "light jazz", "quirky"], E4: ["epic", "industrial pulse", "rising"],
    E5: ["piano drama", "suspense strings", "warm family"], E6: ["cinematic", "behind the scenes"], E7: ["sleep ambient", "soft piano", "drone"], E8: ["news pulse", "modern electronic"] }[e] || ["ambient"];
}

export function rulesFor(r, p) {
  const e = engineOf(r.engine), W = WRITE[r.language] || WRITE.EN, sig = p.format.signature;
  return `# ${r.channel}: channel rules
<!-- generated by ${GEN} on ${p.generated} from channels/portfolio.csv row ${r.no}; edit freely (the generator never overwrites a file without "generatedBy" in profile.json) -->

Faceless ${W.name} channel #${r.no} of the network (wave ${r.wave}), made with the shared pipeline \`projects/network-auto/\`
(engine **${r.engine}**: ${e.what}). Read \`profile.json\` first. Topics: \`topics.md\`.

## Lane
- **${r.angle}** (niche: ${r.niche}; ${r.type}).
- Audience: ${p.audience}.
- If a topic is also on another channel of the SAME language, only one channel makes it (\`node projects/network-hq/hq.mjs check-topics\`).

## Format: ${p.format.name} (unique to this channel)
- ${p.format.spine}
- Signature graphics (the pipeline's themed kit): ${sig.length ? sig.map((s) => `**${s.kind}** (${s.labels.join(" / ")})`).join(", ") : "none: pictures only, no on-screen text after the title"}.${p.format.chapterWord ? `\n- Chapter cards: "${p.format.chapterWord} I, II …" (${p.format.chapterStyle} style).` : ""}
- Look: background ${p.brand.colors.bg}, accent ${p.brand.colors.accent} / ${p.brand.colors.accent2}; fonts ${p.brand.fonts.title} (titles), ${p.brand.fonts.text} (text), ${p.brand.fonts.data} (numbers). Never another channel's cards, fonts or colours (\`channels/STYLES.md\`).
- Voice: ${p.voice ? `ai33 **${p.voice.name}** (speed ${p.voice.speed})` : "to pick"}; voiceover only, no AI avatar or presenter.
- Length: **${p.targetMinutes[0]}–${p.targetMinutes[1]} min**, script **${p.script.wordsRange[0].toLocaleString("en-US")}–${p.script.wordsRange[1].toLocaleString("en-US")} words**, ${e.scenes[0]}–${e.scenes[1]} scenes, a cut every ${e.shot[0]}–${e.shot[1]} s.

## Script
- Written by Claude from the raw sources at the fact-check gate; never a translation of another channel's script; never voiced unchecked.
- Language: ${W.rules}
- Shape: ${e.shape}
- Every number, date, name and quote must be in the sources; disputed points get both sides; "reported" / "according to" where not settled.
- Never: a greeting ("Welcome to ${r.channel}"), "in this video", "smash the like button", hype words, invented quotes or people.
- Title: ${p.titleFormula}.

## Pictures
- ${e.people}
- Real material (archive / Wikimedia Commons / agency photos, maps) at least **${e.realMin}%** of the running time${e.realMin ? "" : " (fiction: AI stills of fictional characters)"}; AI stills only for what no camera could film, tagged on screen.
- Thumbnail: ${p.thumbnail}

## Upload
- Description from the pipeline (hook, chapters, sources, credits, disclosure); tick "altered or synthetic content" when realistic AI stills are used.
${r.language === "EN" ? "" : `- Before the channel goes public: a native ${W.name} speaker checks the first 3 scripts + subtitles (portfolio plan rule).\n`}`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const force = process.argv.includes("--force"), only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const voices = existsSync(path.join(import.meta.dirname, "voices/assign.json")) ? JSON.parse(readFileSync(path.join(import.meta.dirname, "voices/assign.json"), "utf8")) : {};
  let made = 0, kept = 0;
  for (const r of portfolio().filter((r) => r.status === "NEW" && (!only.length || only.includes(r.id)))) {
    const dir = path.join(ROOT, "channels", r.id), pf = path.join(dir, "profile.json"), rf = path.join(dir, "rules.md");
    const old = existsSync(pf) ? JSON.parse(readFileSync(pf, "utf8")) : null;
    if (old && !(force && old.generatedBy === GEN)) { kept++; continue; }
    mkdirSync(dir, { recursive: true });
    const p = profileFor(r, voices[r.id]);
    if (old?.handle && !old.handle.startsWith("(not created")) p.handle = old.handle;
    writeFileSync(pf, JSON.stringify(p, null, 2) + "\n");
    if (!existsSync(rf) || force) writeFileSync(rf, rulesFor(r, p));
    made++;
  }
  console.log(`✓ ${made} channel profiles written, ${kept} kept (hand-made)`);
}
