// One test line per language with that language's first assigned voice → voices/test/<lang>-<channel>.mp3
import { readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { tts } from "../../../scripts/ai33-tts.mjs";
const D = import.meta.dirname, A = JSON.parse(readFileSync(path.join(D, "assign.json"), "utf8"));
const LINE = { en: "In the summer of 1912, nobody believed the ship could sink.", ur: "انیس سو بارہ کی گرمیوں میں کسی کو یقین نہیں تھا کہ یہ جہاز ڈوب سکتا ہے۔", hi: "उन्नीस सौ बारह की गर्मियों में किसी को यकीन नहीं था कि यह जहाज़ डूब सकता है।", ar: "في صيف عام ألف وتسعمئة واثني عشر، لم يصدق أحد أن السفينة قد تغرق.", es: "En el verano de 1912, nadie creía que el barco pudiera hundirse.", de: "Im Sommer 1912 glaubte niemand, dass das Schiff sinken könnte.", pt: "No verão de 1912, ninguém acreditava que o navio pudesse afundar.", id: "Pada musim panas tahun 1912, tidak ada yang percaya kapal itu bisa tenggelam.", tr: "1912 yazında, kimse geminin batabileceğine inanmıyordu.", bn: "উনিশশো বারো সালের গ্রীষ্মে কেউ বিশ্বাস করেনি যে জাহাজটি ডুবতে পারে।", fr: "À l'été 1912, personne ne croyait que le navire pouvait couler." };
const only = process.argv.slice(2);
const pick = only.length ? only.map((id) => [id, A[id]]) : Object.entries(Object.fromEntries(Object.entries(A).reverse().map(([id, v]) => [v.lang, [id, v]]))).map(([, x]) => x);
await Promise.all(pick.map(async ([id, v]) => {
  const out = path.join(D, "test", `${v.lang}-${id}.mp3`);
  if (existsSync(out)) return console.log(`= ${path.basename(out)}`);
  try { await tts(v.id, LINE[v.lang], out); console.log(`✓ ${path.basename(out)} ${statSync(out).size} bytes  ${v.name}`); }
  catch (e) { console.log(`✗ ${id} ${v.lang}: ${e.message.slice(0, 200)}`); }
}));
