// Writes LAUNCH-PLAN.md: the 3-day (user deadline: all started before Fri 2026-12-25) order of all NEW channels (wave order, 3 first videos started per day, languages mixed)
// + the ai33 credit estimate per day. Re-run after the portfolio changes: node projects/network-auto/launch-plan.mjs [start-date]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { portfolio } from "./gen-channels.mjs";
const ROOT = path.resolve(import.meta.dirname, "../..");
const start = new Date((process.argv[2] || "2026-12-22") + "T12:00:00Z"), DAYS = Number(process.argv[3] || 3), CREDITS = 776000;
const rows = portfolio().filter((r) => r.status === "NEW").map((r) => {
  const p = JSON.parse(readFileSync(path.join(ROOT, "channels", r.id, "profile.json"), "utf8"));
  const topic = (readFileSync(path.join(ROOT, "channels", r.id, "topics.md"), "utf8").match(/^\s*1\.\s+(.+)$/m) || [, "?"])[1].replace(/\*\*/g, "").trim();
  const chars = p.script.wordsTarget * (["EN", "ES", "DE", "FR", "PT-BR", "ID", "TR"].includes(r.language) ? 6 : 5.5);
  return { ...r, p, topic, credits: Math.round(chars * 1.25) };
});
// inside a wave: alternate languages/engines so one day is not all one language (native checks + voices spread out)
const order = [];
for (const w of ["W1", "W2", "W3", "W4", "W5", "W6"]) {
  const FIRST = ["black-box", "fallen-empires"]; // the two proof videos (already at the script gate) open day 1
  const list = rows.filter((r) => r.wave === w).sort((a, b) => (FIRST.includes(b.id) ? 1 : 0) - (FIRST.includes(a.id) ? 1 : 0)), out = [];
  while (list.length) { const last = out.at(-1); const i = list[0] && ["black-box", "fallen-empires"].includes(list[0].id) ? 0 : Math.max(0, list.findIndex((r) => !last || (r.language !== last.language && r.engine !== last.engine))); out.push(list.splice(i, 1)[0]); }
  order.push(...out);
}
const PER_DAY = Math.ceil(rows.length / DAYS);
let md = `# Network Auto: ${DAYS}-day launch plan (all ${order.length} NEW channels)\n\nMade by \`launch-plan.mjs\` on ${new Date().toISOString().slice(0, 10)}. Pipeline: one shared cloud pipeline (\`projects/network-auto\`, PLAN.md) for every NEW channel.\n`
  + `Deadline (user, 2026-12-22): **every channel STARTED before Friday 2026-12-25** → **${PER_DAY} channels start per day**. \"Started\" = ▶ Start pressed: cloud research + Claude script/fact check done, waiting for your script approval. Order = waves W1 → W6, languages mixed inside a day.\n`
  + `Every video goes: ▶ Start in Network HQ → cloud research → Claude script + fact check → **you approve the script** → cloud voice + photos + AI stills → Claude scene plan → **you approve the draft** → cloud final render + description + thumbnails → **you upload**.\n\n`
  + `Start = press ▶ Start on the topic in Network HQ (channel page → Topics) or tell Claude "start <channel>". A video started on day N is usually ready to upload on day N+1 to N+3 (two approvals + Claude gates).\n\n`;
let day = 0, cum = 0;
md += `| Day | Date | Channel (wave · language · engine) | First topic | ai33 credits (est.) | Running total |\n|---|---|---|---|---|---|\n`;
order.forEach((r, i) => {
  if (i % PER_DAY === 0) day++;
  cum += r.credits;
  const d = new Date(start.getTime() + (day - 1) * 864e5).toISOString().slice(0, 10);
  md += `| ${i % PER_DAY === 0 ? day : ""} | ${i % PER_DAY === 0 ? d : ""} | **${r.channel}** (${r.wave} · ${r.language} · ${r.engine}) | ${r.topic.replace(/\|/g, "/")} | ${r.credits.toLocaleString("en-US")} | ${cum.toLocaleString("en-US")}${cum > CREDITS && cum - r.credits <= CREDITS ? " ⚠ credits run out here" : ""} |\n`;
});
const over = order.findIndex((r, i) => order.slice(0, i + 1).reduce((a, x) => a + x.credits, 0) > CREDITS);
md += `\n## Budget check\n- ai33: the first videos of all ${order.length} channels need ≈ **${cum.toLocaleString("en-US")} credits**; the account has ≈ ${CREDITS.toLocaleString("en-US")} (Network HQ → Keys shows the live number). `
  + (over >= 0 ? `That lasts until about **video ${over} (day ${Math.ceil(over / PER_DAY)} of ${DAYS})**: top up ai33 before then (the 3 sleep channels alone use ~${order.filter((r) => r.engine.startsWith("E7")).reduce((a, r) => a + r.credits, 0).toLocaleString("en-US")}).` : "Enough.") + `\n`
  + `- AI stills: free Kaggle GPU ≈ 30 h/week → only ~3 videos/day get full AI stills (~10–12 in these 3 days). The rest run on real photos + the channel's graphics (allowed by every engine except E3 cartoon / E5 drama). Without Kaggle keys as repo secrets the videos use real photos + graphics only (E3 cartoon and E5 drama channels NEED AI stills: start them only when Kaggle works).\n`
  + `- GitHub Actions: the repo is public (unlimited free minutes); up to 20 render jobs run at once.\n`
  + `- Claude gates: 86 script gates in 3 days ≈ 29/day. The hourly task \`claude-gates-24x7\` does 2 per hour (≈ 48/day) plus Claude sessions in parallel (lock files in \`projects/network-hq/gate-locks/\`).\n\n`
  + `## What is REALLY possible by Friday 2026-12-25\n`
  + `- **All ${order.length} channels started** (research + Claude script + fact check, waiting for your approval): YES, if the GitHub repo + token exist by the evening of 2026-12-22 (one sign-in by you). Without GitHub Claude runs research on the PC, ~25–30 channels/day.\n`
  + `- **Your script approvals:** ${order.length} scripts of 1,800–4,000 words = ~${Math.round(order.length*8/60)} hours of reading at ~8 min each. Realistic: skim + approve ~30/day.\n`
  + `- **Voice:** ai33 credits cover ~${over >= 0 ? over : order.length} first videos; the rest wait for a top-up (no voice → no draft).\n`
  + `- **Finished, upload-ready videos by Friday:** about **15–25** (voice → photos → AI stills → Claude scene plan → your draft approval → cloud render takes 1–2 days per video; Kaggle stills ~3/day are the slowest part). The other channels have their first video ready during the week after.\n\n`;
md += `## Only YOU can do these\n1. **Create each YouTube channel** (name = the channel name above, own Google/Brand account) **and tell Claude the handle** (@...). Claude writes it into \`channels/<id>/profile.json\`. Best: create the 3 channels of a day the day before.\n`
  + `2. **Approve every script** in Network HQ (Approvals tab) — this starts the paid voice. Send it back with a note if something is wrong.\n`
  + `3. **Approve every draft** (watch the draft preview / frame sheet) — this starts the final render.\n`
  + `4. **Upload** the final video (mp4 + srt + description + thumbnail from the release / HQ) to YouTube, tick "altered or synthetic content" when the description says so, then press "uploaded" in HQ with the link.\n`
  + `5. **Once:** sign in to GitHub in Chrome so Claude can create the repo \`network-auto\` + its token, then add the repo secrets on GitHub → network-auto → Settings → Secrets → Actions: **AI33_API_KEY** (voice; until then the PC makes the voice with \`cloud.mjs pc-voice\`), **KAGGLE_USERNAME** + **KAGGLE_KEY** (AI stills), optional **GEMINI_API_KEY** / **GROQ_API_KEY** (free script drafts). Claude never pastes keys into GitHub.\n`
  + `6. **Non-English channels:** before a channel goes public, a native speaker checks its first 3 scripts + subtitles (UR/HI/AR/ES/DE/FR/ID/PT-BR/TR/BN). The AI voice test lines are in \`projects/network-auto/voices/test/\`.\n`
  + `7. **Top up ai33 credits** before the day marked ⚠ above.\n`;
writeFileSync(path.join(import.meta.dirname, "LAUNCH-PLAN.md"), md);
console.log(`LAUNCH-PLAN.md: ${order.length} channels over ${day} days, ${cum} credits (over budget at video ${over})`);
