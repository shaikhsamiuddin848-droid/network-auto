// Free Microsoft voices (edge-tts) for every channel (user's decision 2026-12-29: "make the videos with free voices").
//   node projects/network-auto/voices/free.mjs on     profile.json / auto-profile.json get a free voice; the paid one is kept in voice.paid
//   node projects/network-auto/voices/free.mjs off    the paid voices come back
//   node projects/network-auto/voices/free.mjs list   who has which voice
// Then: cloud.mjs engine|sync of the pipelines + hq.mjs deploy. free.json = { on, voices }; gen-channels.mjs and old-channels.mjs read it too.
// Each channel has its own voice + speed + pitch, so no two channels sound exactly the same. The voice is made on the PC, not in the cloud.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
const HERE = import.meta.dirname, ROOT = path.resolve(HERE, "../../.."), FILE = path.join(HERE, "free.json");
const J = (f, d) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return d; } };
export const state = () => J(FILE, { on: false, voices: {} });
/** the voice a profile must use now: the free one while the switch is on */
export function pick(id, voice) {
  const s = state(), f = s.on && s.voices[id]; if (!f || !voice) return voice;
  if (voice.engine === "edge-tts") return voice; // the channel always had a free voice
  const { paid, ...old } = voice;
  return { engine: "edge-tts", id: f.id, rate: f.rate, pitch: f.pitch, name: f.name, speed: 1, ...(old.wpm ? { wpm: old.wpm } : {}), note: "Free Microsoft voice (edge-tts, made on the PC). Switch: projects/network-auto/voices/free.mjs", paid: paid || old };
}
const OWN = { // the channels that are on YouTube already, and the old ones with a chosen free voice
  "strange-earth": ["en-GB-RyanNeural", "-4%"], "deep-time": ["en-GB-ThomasNeural", "-6%"], "crooked-borders": ["en-US-SteffanNeural", "-2%"], "planeta-extrano": ["es-MX-DaliaNeural", "-4%"], "bumi-aneh": ["id-ID-ArdiNeural", "-4%"],
  "maple-street": ["en-US-GuyNeural", "-6%", "-2Hz"],
  "odd-origins": ["en-US-AndrewMultilingualNeural", "-6%"], "buried-atlas": ["en-US-RogerNeural", "-6%"], "last-light": ["en-US-RogerNeural", "-4%", "-8Hz"], "bell-to-bell": ["en-US-SteffanNeural", "+4%", "-6Hz"], "dernier-souffle": ["fr-FR-HenriNeural", "-4%"],
};
const POOL = {
  EN: "US-BrianMultilingual US-AvaMultilingual US-Christopher US-EmmaMultilingual US-Guy US-Michelle US-Eric US-Aria CA-Liam US-Jenny US-Brian US-Ava GB-Oliver GB-Sonia US-AndrewMultilingual US-Emma CA-Clara US-Roger GB-Hollie US-Steffan IE-Connor AU-Natasha".split(" ").map((x) => `en-${x}Neural`),
  ES: "US-Alonso US-Paloma MX-Jorge CO-Salome CO-Gonzalo PE-Camila PE-Alex CR-Maria MX-Dalia".split(" ").map((x) => `es-${x}Neural`), ID: ["id-ID-GadisNeural", "id-ID-ArdiNeural"], DE: ["de-DE-ConradNeural", "de-DE-TanjaNeural", "de-DE-ChristophNeural", "de-AT-IngridNeural"],
  FR: ["fr-FR-YvetteNeural"], "PT-BR": ["pt-BR-AntonioNeural", "pt-BR-FranciscaNeural"], TR: ["tr-TR-AhmetNeural", "tr-TR-EmelNeural"], AR: "SA-Hamed SA-Zariyah JO-Taim AE-Fatima KW-Fahed JO-Sana AE-Hamdan QA-Amal".split(" ").map((x) => `ar-${x}Neural`), BN: ["bn-BD-PradeepNeural", "bn-BD-NabanitaNeural", "bn-IN-BashkarNeural"],
};
const TURN = [[-3, 0], [0, -6], [-5, 5], [-1, -10]]; // speed %, pitch Hz for the 1st, 2nd, ... channel with the same voice
const sign = (n, u) => `${n < 0 ? "-" : "+"}${Math.abs(n)}${u}`;
const label = (v, r, p) => `${v.split("-").slice(2).join("-").replace(/Multilingual|Neural/g, "")}${/Multi/.test(v) ? " 2" : ""} (free Microsoft ${v.slice(0, 5)}, ${r}, ${p})`;
export function assign(rows) {
  const used = {}, out = {};
  for (const [id, [v, r, p = "+0Hz"]] of Object.entries(OWN)) out[id] = { id: v, rate: r, pitch: p, name: label(v, r, p) };
  const next = {};
  for (const r of rows) {
    if (out[r.id]) continue;
    const l = POOL[r.language]; if (!l) throw new Error(`no free voices for ${r.language} (${r.id})`);
    const k = next[r.language] = (next[r.language] ?? -1) + 1, v = l[k % l.length], [a, h] = TURN[Math.floor(k / l.length) % TURN.length], e = String(r.engine).slice(0, 2);
    let rate = sign(a + (e === "E7" ? -15 : e === "E8" ? 5 : e === "E5" ? -3 : 0), "%"), n = h;
    while (Object.values(out).some((x) => x.id === v && x.rate === rate && x.pitch === sign(n, "Hz"))) n -= 4;
    out[r.id] = { id: v, rate, pitch: sign(n, "Hz"), name: label(v, rate, sign(n, "Hz")) };
  }
  return out;
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const cmd = process.argv[2];
  import("../gen-channels.mjs").then(({ portfolio }) => { // not awaited: gen-channels.mjs imports this file
  const rows = portfolio();
  if (cmd === "on" || cmd === "off") {
    writeFileSync(FILE, JSON.stringify({ on: cmd === "on", since: new Date().toISOString(), voices: assign(rows) }, null, 1) + "\n");
    let n = 0;
    for (const r of rows) for (const f of ["profile.json", "auto-profile.json"]) {
      const file = path.join(ROOT, "channels", r.id, f), p = J(file); if (!p?.voice) continue;
      const v = cmd === "on" ? pick(r.id, p.voice) : p.voice.paid || p.voice;
      if (JSON.stringify(v) === JSON.stringify(p.voice)) continue;
      p.voice = v; writeFileSync(file, JSON.stringify(p, null, 2) + "\n"); n++;
    }
    console.log(`free voices ${cmd}: ${n} profiles changed`);
  } else for (const r of rows) console.log(r.id.padEnd(24), J(path.join(ROOT, "channels", r.id, "profile.json"))?.voice?.name || "-");
  });
}
