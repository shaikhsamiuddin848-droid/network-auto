// Urdu videos: the voice transcript comes back in Hindi (Devanagari) letters with spelling errors, and mix-explainer.mjs turns
// vo/sNN.srt into the YouTube captions. This keeps every cue TIME and puts the real script text (vo/sNN.txt) back into the cues.
//   node projects/network-auto/fix-captions.mjs <channel>--<topic>      (safe to run twice; originals stay in vo/srt-heard/)
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import path from "node:path";
const slug = process.argv[2], ROOT = path.resolve(import.meta.dirname, "../.."), vo = path.join(ROOT, "projects", slug.split("--")[0], slug, "vo");
// both scripts → the same rough consonant letters
const D = { क: "k", ख: "k", ग: "g", घ: "g", च: "c", छ: "c", ज: "j", झ: "j", ट: "t", ठ: "t", त: "t", थ: "t", ड: "d", ढ: "d", द: "d", ध: "d", ण: "n", न: "n", "ं": "n", "ँ": "n", प: "p", फ: "f", ब: "b", भ: "b", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "s", ष: "s", स: "s", ह: "h" };
const U = { ک: "k", ق: "k", خ: "k", گ: "g", غ: "g", چ: "c", ج: "j", ز: "j", ذ: "j", ض: "j", ظ: "j", ژ: "j", ٹ: "t", ت: "t", ط: "t", ڈ: "d", د: "d", ڑ: "r", ر: "r", ن: "n", ں: "n", پ: "p", ف: "f", ب: "b", م: "m", ی: "y", ئ: "y", ل: "l", و: "v", ش: "s", س: "s", ص: "s", ث: "s", ہ: "h", ح: "h" };
const letters = (w, M) => [...w.normalize("NFD").replace(/[डढ]़/g, "र")].map((c) => M[c]).filter(Boolean);
const soft = (c) => (c === "v" || c === "y" || c === "h" || c === "n" ? 0.4 : 1);
let done = 0;
for (const f of readdirSync(vo).filter((x) => /^s\d\d\.srt$/.test(x))) {
  const n = f.slice(1, 3), keep = path.join(vo, "srt-heard"), src = path.join(keep, f);
  const heard = existsSync(src) ? src : path.join(vo, f);
  const cues = readFileSync(heard, "utf8").replace(/\r/g, "").trim().split(/\n\n+/).map((c) => { const l = c.split("\n"), i = l.findIndex((x) => x.includes("-->")); return { tm: l[i], text: l.slice(i + 1).join(" ") }; }).filter((c) => c.tm);
  if (!/[\u0900-\u097f]/.test(cues.map((c) => c.text).join(""))) continue;
  const words = readFileSync(path.join(vo, `s${n}.txt`), "utf8").replace(/\s+/g, " ").trim().split(" ");
  const A = [], ends = [], B = [], wordAt = [];
  for (const c of cues) { A.push(...letters(c.text, D)); ends.push(A.length); }
  words.forEach((w, i) => { for (const l of letters(w, U)) { B.push(l); wordAt.push(i); } });
  const R = A.length + 1, C = B.length + 1, cost = new Float32Array(R * C), step = new Uint8Array(R * C);
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    if (!i && !j) continue;
    let best = Infinity, s = 0;
    if (i && j) { const v = cost[(i - 1) * C + j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1.2); if (v < best) { best = v; s = 1; } }
    if (i) { const v = cost[(i - 1) * C + j] + soft(A[i - 1]); if (v < best) { best = v; s = 2; } }
    if (j) { const v = cost[i * C + j - 1] + soft(B[j - 1]); if (v < best) { best = v; s = 3; } }
    cost[i * C + j] = best; step[i * C + j] = s;
  }
  const map = new Array(R).fill(0); // heard letter position → script letter position
  for (let i = R - 1, j = C - 1; i || j; ) { map[i] = Math.max(map[i], j); const s = step[i * C + j]; if (s === 1) { i--; j--; } else if (s === 2) i--; else j--; }
  const startOf = (k) => wordAt.indexOf(k);
  let from = 0; const out = [];
  cues.forEach((c, k) => {
    let to = words.length;
    if (k < cues.length - 1) { // nearest word boundary to the aligned letter
      const pos = map[ends[k]], w = wordAt[Math.min(pos, B.length - 1)] ?? words.length;
      const a = startOf(w), next = wordAt.lastIndexOf(w) + 1;
      to = pos - a <= next - pos ? w : w + 1;
      if (to < words.length && /[۔؟،:]$/.test(words[to]) && !/[۔؟،:]$/.test(words[to - 1] || "")) to++; // keep a clause together
      to = Math.max(to, from + 1);
    }
    const t = words.slice(from, to).join(" "); from = to;
    out.push(`${k + 1}\n${c.tm}\n${t}\n`);
  });
  if (from !== words.length || out.some((x) => !x.split("\n")[2])) throw new Error(`s${n}: captions do not line up with the script`);
  mkdirSync(keep, { recursive: true }); if (heard !== src) copyFileSync(heard, src);
  writeFileSync(path.join(vo, f), out.join("\n")); done++;
  console.log(`s${n}: ${cues.length} cues, ${words.length} words, mismatch ${(cost[R * C - 1] / B.length).toFixed(2)}`);
}
console.log(done ? `✓ ${slug}: ${done} scenes now have the real script text` : `· ${slug}: captions already fine`);
