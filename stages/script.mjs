// Stage "script" (Network Auto): free-LLM FIRST DRAFT only, in the channel's language and format (channels/<id>/rules.md)
// → research/draft.md. Never voiced as is: the Claude gate (packet.mjs factcheck) rewrites + checks it. No free LLM → skipped.
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { dirOf, topicOf, ask, logTo, llmAvailable, words, spec, rulesOf, LANGS } from "../lib.mjs";
const jsonOf = (t) => { const m = t.match(/\{[\s\S]*\}/); if (!m) throw new Error("no JSON in answer"); return JSON.parse(m[0]); };
// A broken free-AI answer never blocks the video: Claude writes the script from the sources at the fact-check gate.
export default async function script(slug) {
  try { return await draftScript(slug); }
  catch (e) { logTo(slug, "script")(`free-AI draft failed (${String(e.message || e).slice(0, 200)}): Claude writes the script from the sources`); return { byClaude: true, draftError: String(e.message || e).slice(0, 300) }; }
}
async function draftScript(slug) {
  const t = topicOf(slug), dir = dirOf(slug), log = logTo(slug, "script"), S = spec(slug), lang = LANGS[S.lang]?.name || "English";
  if (!llmAvailable()) { log("no free LLM here: Claude writes the script from the sources"); return { byClaude: true }; }
  const RULES = rulesOf(S.ch).slice(0, 9000);
  const facts = existsSync(path.join(dir, "research/facts.md")) ? readFileSync(path.join(dir, "research/facts.md"), "utf8").slice(0, 30000) : "";
  const n = Math.round((S.scenes[0] + S.scenes[1]) / 2), target = Math.round((S.words[0] + S.words[1]) / 2), per = Math.round(target / n);
  const outline = jsonOf(await ask(`${RULES}\n\nTOPIC: ${t.topic}\n\nRESEARCH FACTS:\n${facts || "(fiction: invent an original story that follows the rules)"}\n\n---\nPlan a ${n}-scene video (~${target} words of narration in ${lang}) in this channel's format. Group the scenes into 4–8 chapters.\nReturn ONLY JSON: {"title": "<in ${lang}, ≤ 60 characters>", "scenes": [{"n": 1, "title": "<3-5 words>", "chapter": "<chapter name if a new chapter starts here, else empty>", "beats": "<what this scene tells>"}]}`, { json: true, maxTokens: 8000 }));
  outline.scenes = (outline.scenes || []).filter((x) => x && x.title).slice(0, n).map((x, i) => ({ ...x, n: i + 1 }));
  if (outline.scenes.length < S.scenes[0] - 2) throw new Error(`outline has ${outline.scenes.length} scenes`);
  log(`✓ outline: "${outline.title}" · ${outline.scenes.length} scenes`);
  const vo = [];
  for (const s of outline.scenes) {
    let text = "";
    for (let k = 0; k < 2; k++) {
      text = (await ask(`${RULES}\n\nTOPIC: ${t.topic}\nOUTLINE: ${outline.scenes.map((x) => `${x.n}. ${x.title}`).join(" | ")}\n\nFACTS:\n${facts.slice(0, 14000)}\n\nPREVIOUS SCENE ENDED WITH: ${vo.length ? vo.at(-1).slice(-300) : "(cold open)"}\n\n---\nWrite the narration for scene ${s.n} "${s.title}": ${s.beats}\nIn ${lang} only. ${per - 25}–${per + 25} words, one paragraph of spoken narration. Output only the narration.`, { maxTokens: 2500 }))
        .replace(/^\s*(\*\*)?(Scene|Narration)[^\n]*\n/i, "").replace(/[*#_]/g, "").replace(/\s*\n+\s*/g, " ").trim();
      if (words(text) >= per * 0.7) break;
    }
    vo.push(text); log(`✓ scene ${s.n}: ${words(text)} words`);
  }
  const total = vo.reduce((a, v) => a + words(v), 0);
  writeFileSync(path.join(dir, "research/draft.md"), `# FREE-LLM DRAFT (not checked): ${outline.title}\n\n${outline.scenes.map((s, i) => `## Scene ${s.n}: ${s.title}${s.chapter ? ` [chapter: ${s.chapter}]` : ""}\n${vo[i]}\n`).join("\n")}`);
  log(`draft: ${total} words → Claude rewrites + checks it next`);
  return { words: total, draft: true };
}
