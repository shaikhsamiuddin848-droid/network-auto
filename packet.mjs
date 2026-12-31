// The two Claude gates of the network pipeline, as one prompt each ("packet") + a strict check of Claude's answer.
// Generic over every NEW channel: the channel's rules.md + profile.json + engine (engines.mjs) shape the prompt and the checks.
//   buildPacket(slug, gate) → { text, images }   gate = factcheck (write + fact check the script) | plan (picture per sentence)
//   applyAnswer(slug, gate, answer)               parse, check against the channel rules, write the files, open the next step
//   node projects/network-auto/packet.mjs build <slug> <factcheck|plan>
//   node projects/network-auto/packet.mjs apply <slug> <factcheck|plan> <answer.txt>
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from "node:fs";
import path from "node:path";
import { ROOT, dirOf, readJson, writeJson, setStage, loadState, rel, topicOf, words, spec, rulesOf, LANGS } from "./lib.mjs";
import { useClips, clipRule } from "./stages/clips-core.mjs";
import { GRAPHICS } from "./build-scenes.mjs";
import { tracksOf } from "./stages/music-bed.mjs";
/** true when a paragraph is mostly English (a quoted English name or title is fine) */
export const inEnglish = (t) => (String(t).match(/\b(the|these|this|that|they|are|was|were|with|of|from|and|which|have|has|its|by|for)\b/gi) || []).length > 0.08 * String(t).split(/\s+/).length;

const BANNED = /\bin this video\b|smash (that|the) like|mind-?blowing|\binsane\b|\[S\d+\]|narrator:|welcome to (the )?channel/i;
const BANNED_TITLE = /shocking|breaking|unreal|watch now|terrif|[!?]{2}|[A-Z]{5,}.*[A-Z]{5,}/;

// ---------------------------------------------------------------- gate 1: script + fact check
function sourcesText(slug, max = 140000) {
  const d = dirOf(slug), sources = readJson(path.join(d, "research/sources.json"), []);
  let left = max;
  return sources.map((s) => {
    const f = path.join(d, "research", s.file);
    const body = (existsSync(f) ? readFileSync(f, "utf8").replace(/\r/g, "") : "").slice(0, Math.min(s.kind === "wikipedia" ? 30000 : 14000, Math.max(3000, left)));
    left -= body.length;
    return `### SOURCE ${s.id}: ${s.title}\n${s.url}\n\n${body}`;
  }).join("\n\n");
}
const sigText = (p) => (p.format?.signature || []).map((s) => `${s.kind} (${s.labels.join(" / ")})`).join(", ");

function factcheckPacket(slug) {
  const S = spec(slug), { p, e } = S, d = dirOf(slug), t = topicOf(slug) || { topic: slug };
  const st = loadState(slug), request = st.stages.factcheck.request || (st.stages.approve_script.status === "rejected" && st.stages.approve_script.note);
  const draftF = path.join(d, "research/draft.md"), old = path.join(d, "voiceover-ai.txt");
  const redo = existsSync(old) && readFileSync(old, "utf8").trim();
  const draft = redo ? readFileSync(path.join(d, "script.md"), "utf8") : existsSync(draftF) ? readFileSync(draftF, "utf8") : "";
  const L = LANGS[S.lang] || LANGS.EN, fiction = e.id === "E5";
  const mins = `${S.minutes[0]}–${S.minutes[1]}`, wr = S.words.map((n) => n.toLocaleString("en-US")).join("–");
  return `You are the writer and fact checker for the faceless YouTube channel ${p.displayName.toUpperCase()} (${L.name}): ${p.angle}.
FORMAT "${p.format?.name}": ${p.format?.spine}
TOPIC: ${t.topic}${t.angle ? "\nANGLE: " + t.angle : ""}${t.title ? "\nWORKING TITLE: " + t.title : ""}
Below: the channel rules${draft ? ", a DRAFT (" + (redo ? "the current script" : "written by a free AI model: it often invents dates, numbers and quotes") + ")" : ""}${fiction ? "" : ", and the RAW SOURCES (Wikipedia + the pages they cite" + (e.research === "news" ? " + recent news articles" : "") + ")"}.

YOUR JOB: ${draft ? "rewrite the draft into" : "write"} the full narration of a ${mins} minute video IN ${L.name.toUpperCase()}${fiction ? " (an ORIGINAL fictional episode)" : ", using ONLY facts in the RAW SOURCES"}.
- ${S.scenes[0]}–${S.scenes[1]} scenes. Each scene = ONE paragraph of spoken narration (${Math.round(S.words[0] / S.scenes[1])}–${Math.round(S.words[1] / S.scenes[0])} words); the last scene short. TOTAL ${wr} words (the voice reads ~${S.wpm} words a minute). Never pad.
- Structure: ${e.shape}
- The format's spine must be audible in the narration: ${p.format?.spine}
${fiction ? "- Original characters and plot only (no copy of a real show); family conflict without graphic violence; no real people or brands." : "- Every number, date, name and quote must be in the sources; \"reported\" / \"according to\" / \"experts think\" where not settled; disputed points get both sides. No invented quotes, people or details."}
- Language: ${p.language}
- No lists, headings, stage directions or source tags inside the narration.
- Title: ${p.titleFormula}; in ${L.name}.
- CHAPTERS: ${e.id === "E7" ? "4–8 gentle section names (shown nowhere on screen; used only for the description)" : `4–8 chapter cards${p.format?.chapterWord ? ` ("${p.format.chapterWord} I…")` : ""}`}, each starting at a scene (not scene 1), with a 1–4 word name in ${L.name}.
- PHOTOS: per scene 2–4 short ENGLISH Wikimedia Commons search phrases for REAL material of what that scene says (the place, the object, archive photos, maps, documents${fiction ? "; for fiction: real places/streets/houses of the setting only, or leave the line empty" : ""}). Never a different place posing as this one.
- RENDERS: ${S.renders[0]}–${S.renders[1]} AI stills (16:9) in ENGLISH prompts for what no camera could film. ${e.people} Prompt = "<subject>, <setting>, <light>" (the pipeline adds the channel's style). Name = short-kebab-case.
${fiction ? "" : "- SOURCES: the pages the video relies on, as they should appear in the YouTube description (\"Title — outlet/author, year: URL\"), 5–14 lines, URLs taken from the sources.\n"}${request ? `- THE CHANNEL OWNER ASKED FOR THESE CHANGES: ${request}\n` : ""}
ANSWER IN EXACTLY THIS FORMAT (plain text, nothing before or after, keep the <<< >>> markers; section names stay in English):
<<<TITLE>>>
the title
<<<ALT TITLES>>>
3 other honest titles, one per line
<<<HOOK>>>
two sentences for the description (no clickbait)
<<<TAGS>>>
10–15 YouTube search tags, comma separated
<<<CHAPTERS>>>
2 | CHAPTER NAME
5 | CHAPTER NAME
(one line per chapter: first scene number | name)
<<<PHOTOS>>>
1: phrase; phrase; phrase
(one line per scene)
<<<RENDERS>>>
1 | short-name | prompt
(scene number | name | prompt)
<<<SOURCES>>>
- Title — outlet, year: https://…
<<<SCENE 1: short scene title>>>
narration paragraph
<<<SCENE 2: short scene title>>>
narration paragraph
… (every scene)
<<<FACTCHECK>>>
- which source supports each key number/date/claim (e.g. "S3: 248 people on board"), what you changed from the draft and why, what you left out because sources disagree${fiction ? " (fiction: write \"original fiction\" + the character look lines)" : ""}

========== CHANNEL RULES ==========
${rulesOf(S.ch)}
${draft ? `\n========== DRAFT ==========\n${draft.slice(0, 40000)}\n` : ""}${fiction ? "" : `\n========== RAW SOURCES ==========\n${sourcesText(slug)}\n`}`;
}

// persons named in the narration — never in an AI prompt
function peopleIn(text) {
  const names = new Set();
  for (const m of text.matchAll(/\b(?:Dr\.?|Professor|Sir|Captain|captain|Colonel|General|King|Queen|Emperor|Sultan|Pharaoh|President|Prime Minister|Mr\.?|Mrs\.?|Ms\.?|pilot|co-pilot|investigator|director|actor|actress)\s+((?:[A-Z][\w'’-]+\s){0,2}[A-Z][\w'’-]+)/g)) names.add(m[1]);
  for (const m of text.matchAll(/\b([A-Z][a-z'’-]+ (?:[A-Z]\.\s)?[A-Z][a-z'’-]+)(?:,| and)? (?:said|wrote|argued|found|told|realized|noticed|led|published|radioed|recalled)/g)) names.add(m[1]);
  return [...names].flatMap((n) => [n, n.split(/\s+/).at(-1)]).filter((n) => n.length > 3);
}

function applyFactcheck(slug, ans) {
  const S = spec(slug), { p, e } = S, d = dirOf(slug), t = ans.replace(/\r/g, ""), fiction = e.id === "E5";
  const sec = (name) => (t.match(new RegExp(`<<<${name}>>>\\s*([\\s\\S]*?)(?=\\n<<<|$)`)) || [, ""])[1].trim();
  const title = sec("TITLE").split("\n")[0].replace(/^["“]|["”]$/g, "").trim(), hook = sec("HOOK").replace(/\s*\n\s*/g, " ");
  const scenes = [...t.matchAll(/<<<SCENE\s+(\d+)\s*:\s*([^>]*)>>>\s*([\s\S]*?)(?=\n<<<|$)/g)].map((m) => ({ n: +m[1], title: m[2].trim(), vo: m[3].replace(/\s*\n+\s*/g, " ").trim() }));
  const errs = [], warn = [];
  if (!title) errs.push("no <<<TITLE>>>");
  if (title.length > 75 || BANNED_TITLE.test(title)) errs.push(`title "${title}" breaks the title rules (≤ 60 chars, no hype / caps)`);
  if (scenes.length < S.scenes[0] - 1 || scenes.length > S.scenes[1] + 2) errs.push(`${scenes.length} scenes (needs ${S.scenes[0]}–${S.scenes[1]})`);
  const per = S.words[1] / S.scenes[0];
  scenes.forEach((s, i) => { if (s.n !== i + 1) errs.push(`scene numbers out of order at ${s.n}`); if (words(s.vo) < 25) errs.push(`scene ${s.n} is almost empty`); if (words(s.vo) > per * 1.9) errs.push(`scene ${s.n} is ${words(s.vo)} words (split it)`); });
  const total = scenes.reduce((a, s) => a + words(s.vo), 0);
  if (total < S.words[0] * 0.95 || total > S.words[1] * 1.08) errs.push(`${total} words (needs ${S.words[0]}–${S.words[1]})`);
  const all = scenes.map((s) => s.vo).join(" ");
  const ban = all.match(BANNED); if (ban) errs.push(`narration has a banned phrase / tag: "${ban[0]}"`);
  if (S.lang !== "EN") { const latin = (all.match(/[A-Za-z]{3,}/g) || []).length / Math.max(1, words(all)); if (["UR", "AR", "HI", "BN"].includes(S.lang) && latin > 0.2) errs.push(`narration is ${Math.round(latin * 100)}% Latin-script words: write it in ${LANGS[S.lang].name} script`); }
  // the free editor once answered a whole scene in English (Bumi Aneh, 2026-12-29)
  if (S.lang !== "EN") for (const s of scenes) if (inEnglish(s.vo)) errs.push(`scene ${s.n} is in English: write it in ${LANGS[S.lang]?.name || S.lang}`);
  const chapters = Object.fromEntries(sec("CHAPTERS").split("\n").map((l) => l.match(/^\s*(\d+)\s*[|:]\s*(.+)$/)).filter(Boolean).map((m) => [String(+m[1]).padStart(2, "0"), m[2].trim().length > 60 ? m[2].trim().slice(0, 60).replace(/\s+\S*$/, "") : m[2].trim()]));
  const nCh = Object.keys(chapters).length; if (nCh < 3 || nCh > 9) errs.push(`${nCh} chapters (needs 4–8)`);
  if (chapters["01"]) delete chapters["01"];
  if (S.lang === "EN" || /^[\x00-\x7f]*$/.test(Object.values(chapters).join(""))) for (const k in chapters) chapters[k] = chapters[k].toUpperCase();
  const photos = Object.fromEntries(sec("PHOTOS").split("\n").map((l) => l.match(/^\s*(\d+)\s*[:.)-]\s*(.*)$/)).filter(Boolean).map((m) => [+m[1], m[2].split(/[;|]/).map((x) => x.trim()).filter(Boolean).slice(0, 4)]));
  if (!fiction && Object.values(photos).filter((x) => x.length).length < scenes.length * 0.6) errs.push(`photo searches for only ${Object.keys(photos).length} of ${scenes.length} scenes`);
  const renders = sec("RENDERS").split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((x) => x.length >= 3 && /^\d+$/.test(x[0]))
    .map(([n, name, ...pr]) => ({ scene: +n, name: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40), prompt: pr.join(" | ") }));
  if (renders.length < Math.max(8, S.renders[0] * 0.6)) errs.push(`only ${renders.length} AI stills (needs ${S.renders[0]}–${S.renders[1]})`);
  const dup = renders.map((r) => r.name).filter((n, i, a) => a.indexOf(n) !== i); if (dup.length) errs.push(`render names used twice: ${[...new Set(dup)].join(", ")}`);
  if (!fiction) {
    const people = peopleIn(all + " " + sec("FACTCHECK"));
    for (const r of renders) {
      const who = people.find((x) => new RegExp(`\\b${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(r.prompt));
      if (who) errs.push(`render "${r.name}" names a real person (${who}): never AI real people`);
      else if (/\b(portrait|selfie|face of|faces of|close-up of (a|the) (man|woman|pilot|captain))\b/i.test(r.prompt)) errs.push(`render "${r.name}" asks for a portrait/face`);
      else if (/\b(man|woman|men|women|person|people|pilots?|crew|passengers?|soldiers?|workers?|climbers?|survivors?|rescuers?|child|children|family|king|queen|emperor|sultan|crowds?|villagers?|fishermen|actors?)\b/i.test(r.prompt.replace(/\b(?:no|without|empty of|devoid of|free of)\s+(?:any\s+)?(?:people|persons?|humans?|figures?|crew|passengers?|men|women|workers?)\b/gi, "")) && !/silhouett|from behind|back view|seen from the back|no faces?|faceless|tiny figures?|distant figures?/i.test(r.prompt))
        errs.push(`render "${r.name}" shows people: only anonymous silhouettes / from behind ("no faces")`);
    }
  }
  const sources = sec("SOURCES").split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter((l) => /https?:\/\//.test(l));
  if (!fiction && sources.length < 4) errs.push(`only ${sources.length} source lines with a URL (needs 5–14)`);
  if (errs.length) throw new Error("Claude's answer was not used: " + errs.slice(0, 10).join("; ") + (errs.length > 10 ? ` (+${errs.length - 10} more)` : "") + ". Fix and apply again.");
  if (title.length > 60) warn.push(`title is ${title.length} characters`);
  const raw = readJson(path.join(d, "research/sources.json"), []);
  writeFileSync(path.join(d, "script.md"), `# ${slug}\n\nChannel: ${p.displayName} (${S.ch}) · engine ${p.engine} · ${S.minutes[0]}–${S.minutes[1]} min (${S.words[0]}–${S.words[1]} words) · ${LANGS[S.lang]?.name}\nRules: channels/${S.ch}/rules.md\nTitle: ${title}\nAlt titles: ${sec("ALT TITLES").split("\n").filter(Boolean).map((a) => `"${a.trim()}"`).join(" · ")}\nFormat: written + fact-checked by Claude from the raw sources (Network Auto), see factcheck.md\n\n`
    + scenes.map((s) => { const n = String(s.n).padStart(2, "0"); return `${chapters[n] ? `# ${chapters[n]}\n\n` : ""}## Scene ${s.n}: ${s.title}\n**VISUAL:** real: ${(photos[s.n] || []).join(" · ")} | AI: ${renders.filter((r) => r.scene === s.n).map((r) => r.name).join(", ")}\n\n**VO:** ${s.vo}\n`; }).join("\n")
    + `\n## Sources\n${sources.map((s) => `- ${s}`).join("\n")}\n\n## Research files\n${raw.map((s) => `- ${s.id} ${s.title}: ${s.url}`).join("\n")}\n`);
  writeFileSync(path.join(d, "voiceover-ai.txt"), scenes.map((s) => s.vo).join("\n\n") + "\n");
  const tags = sec("TAGS").split(/[,،\n]/).map((x) => x.replace(/^#/, "").trim()).filter(Boolean).slice(0, 16);
  writeJson(path.join(d, "publish.json"), { title, hook, tags: [...new Set([...tags, ...(p.publish?.tags || [])])], titleIdeas: sec("ALT TITLES").split("\n").map((x) => x.trim()).filter(Boolean), sources });
  writeJson(path.join(d, "research/outline.json"), { title, chapters, scenes: scenes.map((s) => ({ n: s.n, title: s.title, photoQueries: photos[s.n] || [] })), renders });
  writeFileSync(path.join(d, "factcheck.md"), `# Script + fact check: ${slug} (Claude, ${new Date().toISOString().slice(0, 10)})\n\n${sec("FACTCHECK") || "(no notes given)"}\n\nResult: ${total} words (~${Math.round(total / S.wpm)} min), ${scenes.length} scenes, ${Object.keys(chapters).length} chapters, ${renders.length} AI stills. Title: "${title}"\n`);
  setStage(slug, "script", { status: "done", note: existsSync(path.join(d, "research/draft.md")) ? "free-LLM draft rewritten by Claude" : "written by Claude from the sources" });
  setStage(slug, "factcheck", { status: "done", note: `Claude: ${total} words, ${scenes.length} scenes${warn.length ? " · ⚠ " + warn.join(", ") : ""}`, request: null, error: null });
  setStage(slug, "approve_script", { status: "waiting" });
  return { words: total, minutes: Math.round(total / S.wpm), scenes: scenes.length, title, renders: renders.length, warn };
}

// ---------------------------------------------------------------- gate 2: scene plan
export function sheetsOf(slug) {
  const dir = path.join(dirOf(slug), "work/photos");
  return existsSync(dir) ? readdirSync(dir).filter((f) => /^contact-\d+\.jpg$/.test(f)).sort((a, b) => parseInt(a.slice(8)) - parseInt(b.slice(8))) : [];
}
function planPacket(slug) {
  const S = spec(slug), { p, e } = S, d = dirOf(slug);
  const plan = readJson(path.join(d, "vo/plan.json")), index = readJson(path.join(d, "footage/index.json"), []);
  const outline = readJson(path.join(d, "research/outline.json"), {}), pub = readJson(path.join(d, "publish.json"), {});
  const request = loadState(slug).stages.plan.request, sheets = sheetsOf(slug), ch = outline.chapters || {};
  const cues = Object.keys(plan).sort().map((n) => `SCENE ${n}${ch[n] ? ` (chapter card: ${ch[n]})` : ""} (length ${plan[n].sceneSeconds}s)\n${plan[n].cues.map((c) => `  ${c[0].toFixed(2)}  ${c[1]}`).join("\n")}`).join("\n");
  const list = index.map((x) => `${x.id} | ${x.kind === "ai" ? "AI STILL" : x.clip ? `VIDEO CLIP ${x.dur}s${x.stock ? ", STOCK" : ", real"}` : "real"} | ${x.title.slice(0, 80)} | ${(x.desc || "").slice(0, 120)}${x.date ? " | " + x.date.slice(0, 10) : ""} | scene ${x.scene || "-"}`).join("\n");
  const allowed = e.graphics.filter((g) => g.startsWith("g:"));
  return `You are the picture editor for the faceless YouTube channel ${p.displayName.toUpperCase()} (${LANGS[S.lang]?.name}, engine ${p.engine}). Video: "${pub.title || slug}".
I am attaching ${sheets.length} CONTACT SHEETS (20 numbered pictures each: cNNN = real photos, aNN = our AI stills, vNN = moving VIDEO CLIPS, the sheet shows one frame of each). LOOK AT EVERY PICTURE. Below: the picture list and every narration sentence with its start time.
FORMAT "${p.format?.name}": ${p.format?.spine}
SIGNATURE GRAPHICS of this channel (use each at least 3 times, labels in ${LANGS[S.lang]?.name}): ${sigText(p) || "none (pictures only)"}.

YOUR JOB: choose the picture for every sentence and return the edit plan.
Rules:
- At least ${S.realMin}% of the running time must be REAL material (cNNN and vNN that are not STOCK). Never show a real photo of a DIFFERENT place/object while the narration names this one; mark wrong, off-topic, blurry or text-heavy photos "junk" and never use them.
- A cut every ${S.shot[0]}–${S.shot[1]} seconds; every shot starts exactly on a sentence start time of its scene ("t" = seconds from the scene start; the first shot of each scene is t: 0). Never the same picture twice in a row; reuse a picture at most ${e.id === "E7" ? 2 : 3} times.
${clipRule(index)}${index.some((x) => x.clip && x.kind !== "junk") ? { E3: "- This is a CARTOON channel: a clip is a short real-life break, at most one per scene and never two in a row; the drawings stay the look of the video.\n", E5: "- This is a DRAMA: clips are only establishing shots (street, rain, house) at the start of a scene or between two scenes; never where a character acts or is described.\n", E7: "- SLEEP: a clip may stand 18-29 s, only calm ones (water, sky, forest, candle), never busy or loud pictures.\n" }[S.e.id] || "" : ""}- Scene 01 = the strongest pictures for the cold open (its last shot carries the title card).
${e.id === "E7" ? "- SLEEP: no text on screen at all after the title: only pictures, g:title once at the start and g:end at the very end. Slow, calm, no dramatic images." : `- Extras on a picture (all TRUE, from the script; text in ${LANGS[S.lang]?.name}):
  "note": "SHORT CAPTION" · "num": {"big": "248", "unit": "PEOPLE ON BOARD", "note": "…", "to": 248} (4–8 per video) · "card": {"head": "LABEL", "name": "…", "rows": [["DATE","…"],["PLACE","…"]]}
  "meter": {"label": "…", "value": 0.0-1.0, "text": "72%", "kind": "bar|dial|vertical", "danger": true|false} · "counter": {"label": "…", "value": "35,000 FT"} · "stamp": "TEXT" or {"text": "…", "color": "acc|acc2"} · "scan": "LABEL" · "pos": "50% 20%"
- Full-screen graphics (use the ones that carry the format): ${allowed.join(", ")}
  g:num {"num": {...}} · g:dateline {"date": {"label","pos":0-1,"left","right","title"}} · g:timeline {"timeline": [["1977","…"]], "hi": 0} · g:quote {"quote": {"text","by"}}
  g:bars {"bars": {"title","items": [["label", number, "shown text"]], "line": {"at": number, "label"}, "hi": 0}} · g:versus {"versus": {"l": {"title","text"}, "r": {"title","text"}}}
  g:checklist {"checklist": {"title","items": [["text","ok|no|wait"]]}} · g:ladder {"ladder": {"items": [["1","text"]], "hi": 0}} · g:meter {"meter": {...}} · g:counter {"counter": {"label","value","note"}} · g:title {"title": {"l1","l2"}} · g:end (last shot)`}
- music: 3–6 sections [track, first scene] from: ${tracksOf(S.ch).join(", ") || "(no tracks yet: give [])"}.
- thumbs: 3 options {"img": "aNN or cNNN", "l1": "SMALL WORDS", "hl": "BIG WORD", "side": "left"|"right", "tag": "small tag (optional)", "pos": "50% 50%", "zoom": "120%", "size": "96"}: 2–4 words in ${LANGS[S.lang]?.name} that do NOT repeat the title, one big focal subject, no real faces made by AI.${request ? `\n- THE CHANNEL OWNER ASKED FOR THESE CHANGES: ${request}` : ""}

ANSWER WITH ONE JSON CODE BLOCK ONLY:
\`\`\`json
{ "kinds": { "c001": "real", "c002": "junk" },
  "scenes": { "01": [ { "t": 0, "s": "a03" }, { "t": 5.42, "s": "c014", "note": "…" } ] },
  "music": [["track", "01"]],
  "thumbs": [ { "img": "a03", "l1": "…", "hl": "…", "side": "left" } ] }
\`\`\`
"kinds": "real" or "junk" for EVERY cNNN photo and vNN clip. Include EVERY scene (${Object.keys(plan).sort().join(", ")}).

========== PICTURES (id | type | title | description | date | scene it was searched for) ==========
${list}

========== NARRATION (start time in seconds | sentence) ==========
${cues}
`;
}

export function buildPacket(slug, gate) {
  const text = gate === "factcheck" ? factcheckPacket(slug) : gate === "plan" ? planPacket(slug) : null;
  if (!text) throw new Error("gate must be factcheck or plan");
  const d = dirOf(slug); mkdirSync(path.join(d, "work"), { recursive: true });
  writeFileSync(path.join(d, `work/packet-${gate}.txt`), text);
  const images = gate === "plan" ? sheetsOf(slug).map((f) => rel(path.join(d, "work/photos", f))) : [];
  return { text, images, chars: text.length };
}

async function applyPlan(slug, ans) {
  const S = spec(slug), d = dirOf(slug);
  const m = ans.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, ans.slice(ans.indexOf("{"), ans.lastIndexOf("}") + 1)];
  let j;
  try { j = JSON.parse(m[1]); } catch (e) { throw new Error("Claude's answer is not valid JSON (" + e.message.slice(0, 80) + ")"); }
  const plan = readJson(path.join(d, "vo/plan.json")), index = readJson(path.join(d, "footage/index.json"), []);
  const ids = new Set(index.map((x) => x.id)), errs = [];
  for (const n of Object.keys(plan)) if (!j.scenes?.[n]?.length) errs.push(`scene ${n} missing`);
  for (const [n, beats] of Object.entries(j.scenes || {})) {
    if (!plan[n]) { errs.push(`unknown scene ${n}`); continue; }
    beats.forEach((b, i) => {
      if (typeof b.t !== "number" || !b.s) return errs.push(`scene ${n} shot ${i + 1}: needs "t" and "s"`);
      if (i === 0) b.t = 0;
      if (i > 0 && b.t <= beats[i - 1].t) errs.push(`scene ${n}: times not increasing at ${b.t}`);
      if (b.t >= plan[n].sceneSeconds) errs.push(`scene ${n}: shot at ${b.t}s is after the scene ends (${plan[n].sceneSeconds}s)`);
      if (b.s.startsWith("g:")) { if (!GRAPHICS.includes(b.s)) errs.push(`scene ${n}: unknown graphic ${b.s}`); }
      else if (!ids.has(b.s)) errs.push(`scene ${n}: no picture ${b.s}`);
      else if (j.kinds?.[b.s] === "junk") errs.push(`scene ${n}: uses ${b.s} which it marked junk`);
    });
  }
  for (const [trk] of j.music || []) if (!tracksOf(S.ch).includes(trk)) errs.push(`unknown music track ${trk}`);
  if (errs.length) throw new Error("Claude's plan was not used: " + errs.slice(0, 8).join("; ") + (errs.length > 8 ? ` (+${errs.length - 8} more)` : ""));
  for (const x of index) if (x.kind !== "ai" && j.kinds?.[x.id]) x.kind = j.kinds[x.id] === "junk" ? "junk" : "real";
  writeJson(path.join(d, "footage/index.json"), index);
  const moved = (["E3", "E5", "E7"].includes(S.e.id) ? 0 : useClips(j.scenes, plan, index));
  const pub = readJson(path.join(d, "publish.json"), {});
  writeJson(path.join(d, "edit.json"), { scenes: j.scenes, music: j.music || [], thumbs: (j.thumbs || []).filter((t) => ids.has(t.img)).slice(0, 3), title: j.title || null, by: "Claude", titleText: pub.title });
  const { buildScenes } = await import("./build-scenes.mjs");
  const b = buildScenes(slug);
  if (b.realPct < S.realMin) throw new Error(`plan saved, but real material is only ${b.realPct}% (rule: ≥ ${S.realMin}%). Swap some AI stills for real photos.`);
  setStage(slug, "plan", { status: "done", note: `Claude: ${b.summary}${b.warn.length ? " · " + b.warn.length + " warnings" : ""}`, request: null, error: null });
  // a new plan = a new draft: after a draft was sent back, the old one must never count as done (it would be approved again)
  for (const x of ["draft", "approve_draft", "delivery", "mix", "finish"]) if (loadState(slug).stages[x] && loadState(slug).stages[x].status !== "todo") setStage(slug, x, { status: "todo", note: "", error: null });
  return { summary: b.summary, warn: b.warn, clipsAdded: moved };
}

export async function applyAnswer(slug, gate, answer) {
  if (!answer || answer.trim().length < 50) throw new Error("paste Claude's whole answer");
  mkdirSync(path.join(dirOf(slug), "work"), { recursive: true });
  writeFileSync(path.join(dirOf(slug), `work/answer-${gate}.txt`), answer);
  if (gate === "factcheck") return applyFactcheck(slug, answer);
  if (gate === "plan") return applyPlan(slug, answer);
  throw new Error("gate must be factcheck or plan");
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [cmd, slug, gate, file] = process.argv.slice(2);
  try {
    if (cmd === "build") { const pk = buildPacket(slug, gate); console.log(`✓ ${rel(path.join(dirOf(slug), `work/packet-${gate}.txt`))} (${pk.chars} chars)${pk.images.length ? ` + attach ${pk.images.length} images:\n  ` + pk.images.join("\n  ") : ""}`); }
    else if (cmd === "apply") console.log("✓", JSON.stringify(await applyAnswer(slug, gate, readFileSync(file, "utf8"))));
    else console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 7).join("\n"));
  } catch (e) { console.error("✗", e.message); process.exit(1); }
}
