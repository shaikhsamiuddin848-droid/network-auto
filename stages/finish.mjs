// Stage "finish" (Network Auto): YouTube description (< 5,000 chars: title, hook, disclosure, chapters, sources, credits, footer,
// hashtags; labels in the channel's language) + full photo credits as pinned-comment files + 3 thumbnails from edit.json "thumbs"
// (graphics/compositions/network-brand/thumb.html, themed with the channel's colours/fonts)
// → output/<channel>/<slug>.description.txt, .credits-comment-N.txt, .thumb-1..3.jpg
import { writeFileSync, existsSync, readdirSync, rmSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { ROOT, OUTof, chOf, logTo, dirOf, readJson, profileOf, spec } from "../lib.mjs";
import { buildScenes, themeOf } from "../build-scenes.mjs";
import { musicSet } from "./music-bed.mjs";

const L = { // chapters, sources, credits, music, photos, AI line
  EN: ["Chapters", "Sources", "Credits"], HI: ["अध्याय", "स्रोत", "क्रेडिट"], AR: ["الفصول", "المصادر", "الاعتمادات"],
  ES: ["Capítulos", "Fuentes", "Créditos"], DE: ["Kapitel", "Quellen", "Credits"], FR: ["Chapitres", "Sources", "Crédits"], ID: ["Bab", "Sumber", "Kredit"],
  "PT-BR": ["Capítulos", "Fontes", "Créditos"], TR: ["Bölümler", "Kaynaklar", "Emeği geçenler"], BN: ["অধ্যায়", "সূত্র", "ক্রেডিট"],
};
const ts = (s) => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };

export default async function finish(slug) {
  const log = logTo(slug, "finish"), dir = dirOf(slug), ch = chOf(slug), prof = profileOf(ch), S = spec(slug), OUT = OUTof(slug);
  const [lCh, lSrc, lCred] = L[S.lang] || L.EN;
  mkdirSync(OUT, { recursive: true });
  const pub = readJson(path.join(dir, "publish.json"), {}), plan = readJson(path.join(dir, "vo/plan.json"));
  const outline = readJson(path.join(dir, "research/outline.json"), {}), edit = readJson(path.join(dir, "edit.json"), {});
  const index = readJson(path.join(dir, "footage/index.json"), []), credits = readJson(path.join(dir, "footage/credits.json"), []);
  const used = new Set(buildScenes(slug).used);
  const usedReal = index.filter((x) => x.kind !== "ai" && used.has(x.id)), usedAi = index.filter((x) => x.kind === "ai" && used.has(x.id));
  const start = {}; let acc = 0; for (const n of Object.keys(plan).sort()) { start[n] = acc; acc += plan[n].sceneSeconds; }
  const chapters = [`0:00 ${(outline.scenes || [])[0]?.title || pub.title}`, ...Object.entries(outline.chapters || {}).sort().filter(([n]) => n !== "01").map(([n, name]) => `${ts(start[n] || 0)} ${name}`)];
  const rows = usedReal.map((x) => credits.find((c) => c.file === x.file)).filter(Boolean);
  const stockRows = rows.filter((c) => c.clip && /^(pixabay|pexels):/.test(c.source)), freeClips = rows.filter((c) => c.clip && !stockRows.includes(c)); // real pictures below = photos + clips from Commons
  const free = rows.filter((c) => !stockRows.includes(c));
  const authors = new Set(free.map((c) => c.author)), lics = [...new Set(free.map((c) => c.license))].slice(0, 6);
  const set = musicSet(ch), usedTracks = [...new Set((edit.music || []).map((m) => m[0]))];
  const names = (usedTracks.length ? usedTracks : set.slice(0, 1).map((t) => t.slug)).map((s) => set.find((t) => t.slug === s)?.title || s);
  const music = `Music: ${names.map((t) => `"${t}"`).join(", ")} by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0/)`;
  const p = prof.publish || {};
  const disclaimer = usedAi.length || S.e.id === "E5" ? p.disclaimer : "";
  const sources = (pub.sources || []).map((s) => `- ${s}`);
  const build = (srcLines) => [
    pub.title, "", pub.hook, "", ...(disclaimer ? [disclaimer, ""] : []), `${lCh}:`, ...chapters, "",
    ...(srcLines.length ? [`${lSrc}:`, ...srcLines, ""] : []),
    `${lCred}:`, music, prof.voice?.engine === "edge-tts" ? `Voice: AI voice (Microsoft "${prof.voice.id}").` : `Voice: ai33.pro (ElevenLabs) "${String(prof.voice?.name || "").split(" - ")[0]}".`,
    ...(free.length ? [`${freeClips.length ? "Photos + clips" : "Photos"}: ${free.length - freeClips.length} free-licence photos${freeClips.length ? ` and ${freeClips.length} video clips` : ""} from Wikimedia Commons by ${authors.size} authors (${lics.join(", ")}); full list in the pinned comment.`] : []),
    ...(stockRows.length ? [`Stock footage: ${stockRows.length} clips, ${[...new Set(stockRows.map((c) => c.author))].join(", ")}.`.slice(0, 400)] : []),
    ...(usedAi.length ? [`AI images: ${usedAi.length} stills made with FLUX, tagged on screen.${S.e.id === "E5" ? "" : " No real person is AI-generated."}`] : []), "",
    p.footer || prof.displayName, "", (p.hashtags || []).join(" "),
  ].join("\n");
  let body = build(sources), k = sources.length;
  while (body.length > 4900 && k > 3) body = build([...sources.slice(0, --k), `- +${sources.length - k} (pinned comment)`]);
  const tags = [...new Set([...(pub.tags || []), ...(p.tags || [])])].join(", ");
  writeFileSync(path.join(OUT, `${slug}.description.txt`), `${body}\n\n----- tags (YouTube Studio → Tags) -----\n${tags}\n\n----- tick in YouTube Studio -----\n${usedAi.length ? "Altered or synthetic content: YES (realistic AI images)" : "Altered or synthetic content: no"}\n`);
  for (const f of readdirSync(OUT).filter((f) => f.startsWith(`${slug}.credits-comment-`))) rmSync(path.join(OUT, f));
  const lines = rows.map((c) => `${c.title.replace(/\.[a-z]{3,4}$/i, "")} – ${c.author} – ${c.license} – ${c.page}`);
  if (k < sources.length) lines.unshift(`${lSrc}:`, ...(pub.sources || []), "", "Image credits:");
  const parts = []; let cur = [];
  for (const l of lines) { if ([...cur, l].join("\n").length > 9300) { parts.push(cur); cur = []; } cur.push(l); }
  if (cur.length) parts.push(cur);
  parts.forEach((ls, i) => writeFileSync(path.join(OUT, `${slug}.credits-comment-${i + 1}.txt`), `Image credits (Wikimedia Commons, free licences): (${i + 1}/${parts.length})\n${ls.join("\n")}\n`));
  log(`description: ${body.length} chars · ${chapters.length} chapters · ${rows.length} photos in ${parts.length} pinned comment(s) · ${usedAi.length} AI stills`);
  // thumbnails
  const chrome = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find(existsSync);
  const u = (f) => "file:///" + f.split(path.sep).join("/").replace(/^\//, "");
  const tmp = path.join(process.env.TEMP || "/tmp", "na-auto-thumb");
  const thumbs = (edit.thumbs || []).slice(0, 3), th = themeOf(ch);
  if (!thumbs.length) log("⚠ no thumbs in edit.json: Claude adds 3 (2–4 words that do not repeat the title)");
  if (!chrome && thumbs.length) log("⚠ no Chrome found: thumbnails not made");
  else thumbs.forEach((v, i) => {
    const x = index.find((y) => y.id === v.img); if (!x) return log(`✗ thumb ${i + 1}: no picture ${v.img}`);
    const img = x.kind === "ai" ? path.join(dir, "footage/ai", x.file) : path.join(dir, "footage", x.file);
    const png = tmp + ".png", out = path.join(OUT, `${slug}.thumb-${i + 1}.jpg`);
    const params = { side: th.dir === "rtl" ? "right" : "left", ...v, img: u(img), bg: th.c.bg, text: th.c.text, acc: th.c.acc, acc2: th.c.acc2, ft: th.f.title, mark: prof.displayName, dir: th.dir || "ltr" };
    shoot(chrome, png, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", `--user-data-dir=${tmp}-profile`, "--allow-file-access-from-files", "--virtual-time-budget=8000", "--window-size=1280,720", `--screenshot=${png}`, u(path.join(ROOT, "graphics/compositions/network-brand/thumb.html")) + "?" + new URLSearchParams(params)]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", out]);
    log(`✓ thumbnail ${i + 1}: "${v.l1 || ""} ${v.hl || ""}"`);
  });
  return { descriptionChars: body.length, chapters: chapters.length, pinnedComments: parts.length, thumbs: thumbs.length };
}

// Chrome sometimes writes the picture but never exits (this stopped a finished video for 50 minutes): 90 s per try, 3 tries
function shoot(chrome, png, args) {
  for (let i = 1; ; i++) {
    rmSync(png, { force: true });
    try { execFileSync(chrome, args, { stdio: "ignore", timeout: 90000, killSignal: "SIGKILL" }); } catch (e) { if (i >= 3 && !existsSync(png)) throw e; }
    if (existsSync(png)) return;
    if (i >= 3) throw new Error("Chrome made no thumbnail picture");
  }
}
