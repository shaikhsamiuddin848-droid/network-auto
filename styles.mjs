// Keeps the "Network Auto channels" section of channels/STYLES.md in step with the generated profiles (one row per NEW channel:
// look, fonts, chapter card, signature graphics, voice, music). Run after gen-channels.mjs. Only the marked section is rewritten.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { portfolio } from "./gen-channels.mjs";
const ROOT = path.resolve(import.meta.dirname, "../.."), F = path.join(ROOT, "channels/STYLES.md");
const A = "<!-- network-auto:start -->", B = "<!-- network-auto:end -->";
const rows = portfolio().filter((r) => r.status === "NEW").map((r) => {
  const p = JSON.parse(readFileSync(path.join(ROOT, "channels", r.id, "profile.json"), "utf8"));
  const m = existsSync(path.join(ROOT, "channels", r.id, "music.json")) ? JSON.parse(readFileSync(path.join(ROOT, "channels", r.id, "music.json"), "utf8")).tracks.map((t) => t.title).join(", ") : "";
  const c = p.brand.colors, f = p.brand.fonts;
  return `| ${p.displayName} (\`${r.id}\`) | ${r.language} · ${p.engine} · ${r.wave} | ${p.format.name} | ${c.bg} / ${c.accent} / ${c.accent2} | ${f.title} · ${f.text} · ${f.data} | ${p.format.chapterWord ? `"${p.format.chapterWord}" ${p.format.chapterStyle}` : "none (sleep)"} | ${p.format.signature || "pictures only"} | ${p.voice?.name || "?"} | ${m} |`;
});
const sec = `${A}\n## Network Auto channels (generated: \`projects/network-auto/gen-channels.mjs\` + \`styles.mjs\`)\nAll NEW channels share the themed kit \`graphics/assets/network/nw.js\` (shot engine of kit.js), but every channel has its OWN colours, title font, chapter card, signature graphics, voice and 4 music tracks (checked unique: \`node projects/network-hq/hq.mjs check-formats\`). Thumbnails: \`graphics/compositions/network-brand/thumb.html\` themed per channel.\n\n| Channel | Lang · engine · wave | Format | bg / accent / accent2 | Fonts (title · text · numbers) | Chapter card | Signature graphics | Voice (ai33) | Music (Kevin MacLeod) |\n|---|---|---|---|---|---|---|---|---|\n${rows.join("\n")}\n${B}`;
let t = readFileSync(F, "utf8");
t = t.includes(A) ? t.slice(0, t.indexOf(A)) + sec + t.slice(t.indexOf(B) + B.length) : t.trimEnd() + "\n\n" + sec + "\n";
writeFileSync(F, t);
console.log(`STYLES.md: ${rows.length} Network Auto rows`);
