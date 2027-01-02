// Network Auto: projects/<channel>/<slug>/edit.json → graphics/compositions/<slug>/scene-NN.html
// One generator for every NEW channel: the shot engine (graphics/assets/explainer/kit.js KIT.scene) + the themed network kit
// (graphics/assets/network/nw.js). The theme (colours, fonts, chapter word/style, RTL) comes from channels/<id>/profile.json, the pace
// and allowed graphics from the channel's engine (engines.mjs).
// usage: node projects/network-auto/build-scenes.mjs <slug> [NN ...]
//
// edit.json (Claude's scene plan, checked by packet.mjs):
// { "scenes": { "01": [ beat, ... ] }, "music": [[track, "01"], ...], "thumbs": [ {img,l1,hl,side,tag,pos,zoom,size}, x3 ], "title": {l1,l2} }
// beat = { t: seconds from scene start (on a sentence cue of vo/plan.json), s: picture or graphic, ...extras }
//   s: "cNNN" real photo · "aNN" AI still (tagged) · graphics: g:num {num} · g:dateline {date:{label,pos,left,right,title}} · g:timeline {timeline:[[a,b]],hi}
//      g:quote {quote:{text,by}} · g:bars {bars:{title,items:[[label,value,text]],line:{at,label},hi}} · g:versus {versus:{l:{title,text},r:{title,text}}}
//      g:checklist {checklist:{title,items:[[text,"ok|no|wait"]]}} · g:ladder {ladder:{items:[[label,text]],hi}} · g:meter {meter:{label,value,text,kind}}
//      g:counter {counter:{label,value,note}} · g:title {title:{l1,l2}} · g:end
//   extras on a picture: note · num {big,unit,note,to} · card {head,name,rows:[[k,v]]} · meter {label,value,text,kind} · counter {label,value}
//      stamp "TEXT" or {text,color} · scan "LABEL" · pos "50% 20%"
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { ROOT, dirOf, readJson, chOf, spec, LANGS } from "./lib.mjs";
import { moodShots } from "./stages/moods-core.mjs";

const q = JSON.stringify;
const BLACK = '<div style="width:1920px;height:1080px;background:#000"></div>';
// count-up number: keeps what stands around the digits ("$35", "80%") and the thousands sign of `big` ("1,200", "960.000")
const NUM = /\d[\d.,]*/;
const numHtml = (n) => !n.to ? esc(n.big || "") : NUM.test(n.big || "") ? esc(n.big).replace(NUM, '<span class="num">0</span>') : '<span class="num">0</span>';
const numSep = (n) => String(n.big || "").match(/\d([.,])\d{3}(?!\d)/)?.[1];
const I = (js, x, y, w, at = 0.4, anim = "fade", extra = {}) => ({ js, x, y, w, at, anim, ...extra });
const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const dims = (f) => { try { const [w, h] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", f]).toString().trim().split(",").map(Number); return w / h; } catch { return 1.6; } };
export const GRAPHICS = ["g:num", "g:dateline", "g:era", "g:timeline", "g:quote", "g:bars", "g:versus", "g:checklist", "g:ladder", "g:meter", "g:counter", "g:title", "g:end", "g:page"];
const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
const lum = (h) => { const n = parseInt(h.slice(1), 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };

export function themeOf(ch) {
  const { p } = spec(`${ch}--x`), b = p.brand || {}, col = b.colors || {}, fo = b.fonts || {};
  return { c: { bg: col.bg, surf: col.surface, text: col.text, muted: col.muted, acc: col.accent, acc2: col.accent2 },
    f: { title: fo.title, text: fo.text, mono: fo.data }, chapter: p.format?.chapterWord || "", chapterStyle: p.format?.chapterStyle || "rules",
    dir: LANGS[p.lang]?.rtl ? "rtl" : "ltr", name: p.displayName, mark: b.mark || p.displayName, reconLabel: p.format?.reconLabel || "AI", grade: p.look?.cssGrade };
}
export const fontLink = (fonts) => "https://fonts.googleapis.com/css2?" + [...new Set(fonts.filter(Boolean))].map((f) => `family=${f.replace(/ /g, "+")}:wght@400;500;600;700`).join("&") + "&display=block";

export function buildScenes(slug, only = []) {
  const ch = chOf(slug), S = spec(slug), proj = dirOf(slug), theme = themeOf(ch), C = theme.c, ink = lum(C.bg) > 0.5 ? C.text : C.bg;
  const sleep = S.e.id === "E7", cine = S.e.id === "E4";
  const assets = path.join(ROOT, "graphics/assets", slug), out = path.join(ROOT, "graphics/compositions", slug);
  for (const d of [out, path.join(assets, "photo"), path.join(assets, "ai"), path.join(proj, "work")]) mkdirSync(d, { recursive: true });
  const plan = readJson(path.join(proj, "vo/plan.json")), edit = readJson(path.join(proj, "edit.json"));
  // the counting animation rounds to whole numbers: "8.4 billion" must stand still, not end on 8
  for (const b of Object.values(edit.scenes || {}).flat()) if (b.num && b.num.to !== undefined && !Number.isInteger(+b.num.to)) delete b.num.to;
  // the number that is counted up must be the number on the card: "$5.7T" with to 5700 showed "$5700T"
  for (const b of Object.values(edit.scenes || {}).flat()) if (b.num && b.num.to !== undefined) {
    const m = String(b.num.big || "").match(/\d[\d.,]*/); if (!m) continue;
    const v = +m[0].replace(/[.,]$/, "").replace(/[.,](?=\d{3}(?!\d))/g, "").replace(",", ".");
    if (v !== +b.num.to) { if (Number.isInteger(v)) b.num.to = v; else delete b.num.to; }
  }
  if (!plan || !edit) throw new Error("needs vo/plan.json and edit.json");
  const index = readJson(path.join(proj, "footage/index.json"), []), credits = readJson(path.join(proj, "footage/credits.json"), []);
  const outline = readJson(path.join(proj, "research/outline.json"), {}), pub = readJson(path.join(proj, "publish.json"), {});
  const chapters = { ...(outline.chapters || {}) };
  if (Object.values(chapters).filter((x) => /^LEVEL [IVX]+:/i.test(x)).length >= 3 && existsSync(path.join(dirOf(slug), "script.md"))) // a ladder shows every level, not only the ones the writer made a chapter of
    for (const m of readFileSync(path.join(dirOf(slug), "script.md"), "utf8").matchAll(/^## Scene (\d+): (LEVEL [IVX]+: .+)$/gim)) chapters[m[1].padStart(2, "0")] ||= m[2].trim().toUpperCase();
  const chapterNo = Object.fromEntries(Object.keys(chapters).sort().map((n, i) => [n, i + 1]));
  { const R = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"], cut = (n) => { const m = chapters[n].match(/^\S[^:]*? ([IVX]+):\s*(.+)$/); return m && m[1] === R[chapterNo[n]] ? m[2] : null; }; // the card already says "LEVEL VII" in small letters
    if (Object.keys(chapters).length && Object.keys(chapters).every(cut)) for (const n in chapters) chapters[n] = cut(n); }
  const keys = Object.keys(plan).sort(), last = keys.at(-1);
  const TONE = `<div style="position:absolute;inset:0;background:linear-gradient(0deg,${hexA(ink, .55)},${hexA(ink, 0)} 34%),linear-gradient(180deg,${hexA(ink, .3)},${hexA(ink, 0)} 22%)"></div>`;
  const CAMS = sleep ? [[{ scale: 1.02 }, { scale: 1.1 }], [{ scale: 1.08, x: 50 }, { scale: 1.08, x: -50 }], [{ scale: 1.1 }, { scale: 1.02 }]]
    : [[{ scale: 1.03 }, { scale: 1.12 }], [{ scale: 1.11, x: 40 }, { scale: 1.11, x: -40 }], [{ scale: 1.13 }, { scale: 1.04 }], [{ scale: 1.11, x: -40 }, { scale: 1.11, x: 40 }], [{ scale: 1.05, y: 18 }, { scale: 1.12, y: -18 }]];

  const media = {}, aspect = {}, creditOf = {}, kind = {}, clip = {};
  for (const x of index) {
    const src = x.kind === "ai" ? path.join(proj, "footage/ai", x.file) : path.join(proj, "footage", x.file);
    if (!existsSync(src)) continue;
    const sub = x.kind === "ai" ? "ai" : "photo", dst = path.join(assets, sub, x.file);
    if (!existsSync(dst)) copyFileSync(src, dst);
    media[x.id] = `${sub}/${x.file}`; kind[x.id] = x.kind || "real";
    if (x.clip && existsSync(path.join(proj, "footage", x.clip))) clip[x.id] = { file: x.clip, dur: +x.dur || 0, stock: !!x.stock };
    aspect[x.id] = x.w && x.h ? x.w / x.h : dims(dst);
    const c = credits.find((c) => c.file === x.file);
    if (c && x.kind !== "ai") creditOf[x.id] = `${/^unknown$|^$/i.test(String(c.author).trim()) ? "WIKIMEDIA COMMONS" : String(c.author).replace(/^(Image|Photo) (by|created by) /i, "").replace(/\s*\(.*?\)\s*/g, " ").replace(/,? using .*/i, "").replace(/\s+/g, " ").trim().slice(0, 36)} · ${c.license}`.toUpperCase();
  }
  const BASE = `/assets/${slug}/`;
  const framed = (id) => { const r = aspect[id] || 1, W = 1600, H = 880; const w = Math.round(Math.min(W, H * r)), h = Math.round(w / r);
    return `<div style="position:absolute;left:${(1920 - w) / 2}px;top:${(1080 - h) / 2 - 6}px;width:${w}px;height:${h}px;outline:2px solid ${hexA(C.text, .7)};outline-offset:10px;box-shadow:0 30px 80px rgba(0,0,0,.8);background:url(${BASE}${media[id]}) center/contain no-repeat #111"></div>`; };
  const stats = { real: 0, ai: 0, g: 0, stock: 0, clips: 0, moods: 0, warn: [], used: new Set(), uses: {} };
  let camI = 0, cardNo = 0;
  const clamp01 = (v) => Math.max(0, Math.min(1, +v || 0));

  const graphic = (b) => {
    const items = [];
    if (b.s === "g:dateline" || b.s === "g:era") {
      const e = b.date || b.era || {};
      items.push(I(`NW.dateline(${q(esc(e.label))},${clamp01(e.pos ?? 0.5)},{left:${q(e.left || "")},right:${q(e.right || "")}})`, 0, 850, 1920, 0.5));
      if (e.title) items.push(I(`NW.title(${q(esc(e.title))},${q(esc(e.sub || ""))},{size:96})`, 0, 330, 1920, 0.6));
    } else if (b.s === "g:timeline") { const z = (b.timeline || []).length <= 4 ? 1.3 : 1; items.push(I(`'<div style="zoom:${z}">'+NW.timeline(${q((b.timeline || []).map(([a, c]) => [esc(a), esc(c)]))},{hi:${+b.hi || 0},w:${Math.round(1500 / z)}})+'</div>'`, 210, z > 1 ? 400 : 380, 1500, 0.4, "up")); }
    else if (b.s === "g:quote") items.push(I(`NW.quote(${q(esc(b.quote?.text))},${q(esc(String(b.quote?.by || "")))})`, 210, 290, 1500, 0.4, "up"));
    else if (b.s === "g:num") { const n = b.num || {}; items.push(I(`NW.num(${q(numHtml(n))},${q(esc(n.unit))},{note:${q(esc(n.note))},tail:${numSep(n) === ","}})`, 0, 330, 1920, 0.4, "up", n.to ? { count: { to: +n.to, dur: 1.4, sep: numSep(n) } } : {})); }
    else if (b.s === "g:bars") { const x = b.bars || {}; items.push(I(`NW.bars(${q((x.items || []).map(([l, v, t]) => [esc(l), +v || 0, esc(t ?? v)]))},{title:${q(esc(x.title || ""))},hi:${+x.hi || 0}${x.line ? `,line:${q({ at: +x.line.at || 0, label: esc(x.line.label) })}` : ""}})`, 210, 260, 1500, 0.4, "up")); }
    else if (b.s === "g:versus") { const v = b.versus || {}; items.push(I(`NW.versus(${q({ title: esc(v.l?.title), text: esc(v.l?.text) })},${q({ title: esc(v.r?.title), text: esc(v.r?.text) })})`, 160, 300, 1600, 0.4, "up")); }
    else if (b.s === "g:checklist") { const k = b.checklist || {}; const h = 138 + 80 * (k.items || []).length, z = Math.max(1, Math.min(1.7, 860 / h)); // big enough to read on a phone, in the middle of the page
      items.push(I(`'<div style="zoom:${z.toFixed(2)}">'+NW.checklist(${q(esc(k.title || ""))},${q((k.items || []).map(([t, s]) => [esc(t), s || "ok"]))},{w:${Math.round(1400 / z)}})+'</div>'`, 260, Math.max(60, Math.round((1080 - h * z) / 2)), 1400, 0.4, "up")); }
    else if (b.s === "g:ladder") { const l = b.ladder || {}; items.push(I(`NW.ladder(${q((l.items || []).map(([a, t]) => [esc(a), esc(t)]))},${+l.hi || 0})`, 300, 200, 1200, 0.4, "up")); }
    else if (b.s === "g:meter") { const m = b.meter || {}; items.push(I(`NW.meter(${q(esc(m.label))},${clamp01(m.value)},{value:${q(esc(m.text ?? Math.round(clamp01(m.value) * 100) + "%"))},kind:${q(m.kind || "bar")},danger:${!!m.danger}})`, m.kind === "dial" ? 760 : 410, m.kind === "dial" ? 330 : 440, m.kind === "dial" ? 400 : 1100, 0.4, "up")); }
    else if (b.s === "g:counter") { const k = b.counter || {}; items.push(I(`'<div style="width:1920px;text-align:center">'+NW.counter(${q(esc(k.label))},${q(esc(k.value))},{note:${q(esc(k.note || ""))},size:150})+'</div>'`, 0, 330, 1920, 0.4, "up")); }
    else if (b.s === "g:title") { const t = b.title || splitTitle(pub.title || slug); items.push(I(`NW.title(${q(esc(t.l1))},${q(esc(t.l2 || ""))})`, 0, 400, 1920, 0.5)); }
    else if (b.s === "g:end") {
      items.push(I(`'<div style="width:1920px;display:flex;justify-content:center">'+NW.mark({size:1})+'</div>'`, 0, 300, 1920, 0.6));
      if (!sleep) items.push(I(`'<div style="width:1920px;text-align:center;'+NW.font("mono")+'font-size:30px;letter-spacing:.3em;color:${C.acc}">${esc(S.p.format?.endLine || "SUBSCRIBE")}</div>'`, 0, 820, 1920, 1.6));
    }
    return { fill: C.bg, overJs: "NW.page()", cam: [{ scale: 1.0 }, { scale: 1.035 }], tr: "fade", items: items.map((it) => ({ ...it, js: `NW.onPage(()=>${it.js})` })) };
  };
  const picture = (id, b, i, d) => {
    const s = { tr: sleep ? "fade" : "cut", items: [] };
    // a video clip moves by itself; a shot longer than the clip (or with a scan over it) shows the clip's still instead
    const v = clip[id], moves = v && !b.scan && d + 0.45 <= v.dur;
    if (moves) { mkdirSync(path.join(assets, "clips"), { recursive: true }); const to = path.join(assets, "clips", v.file); if (!existsSync(to)) copyFileSync(path.join(proj, "footage", v.file), to);
      s.video = { src: v.file, start: 0, zoom: [1, 1.03] }; s.over = ""; /* the kit shades clips itself */ s.cam = [{ scale: 1 }, { scale: 1 }]; stats.clips++; }
    else if (v) stats.warn.push(`${id}: shot of ${d}s is longer than the clip (${v.dur}s), its still is shown`);
    if (moves) {} else if (kind[id] !== "ai" && (aspect[id] || 1.6) < 1.45) { s.img = media[id]; s.imgFilter = "blur(34px) brightness(.32) saturate(.6)"; s.over = framed(id) + TONE; s.cam = i % 2 ? [{ scale: 1.0 }, { scale: 1.06 }] : [{ scale: 1.06 }, { scale: 1.0 }]; }
    else { s.img = media[id]; s.imgFilter = kind[id] === "ai" ? "saturate(.95) contrast(1.08) brightness(.94)" : "saturate(.98) contrast(1.05) brightness(.95)"; s.over = TONE; s.cam = CAMS[camI++ % CAMS.length]; if (b.pos) s.imgPos = b.pos; }
    const tagX = theme.dir === "rtl" ? 40 : null;
    if (kind[id] === "ai" && S.e.id !== "E3" && S.e.id !== "E5") s.items.push(I(`NW.recon()`, tagX ?? 1560, 40, null, 0.3));
    else if (creditOf[id]) s.items.push(I(tagX ? `NW.credit(${q(creditOf[id])})` : `'<div style="text-align:right">'+NW.credit(${q(creditOf[id])})+'</div>'`, tagX ?? 40, 40, tagX ? null : 1840, 0.4));
    if (sleep) return s; // sleep: pictures only
    if (b.scan) { s.items.push(I(`NW.scan(${q(media[id])},{label:${q(esc(String(b.scan === true ? "SCAN" : b.scan)))},pos:${q(b.pos || "center")}})`, 0, 0, 1920, 1.0, "wipe", { dur: 2.6, z: 5 }));
      s.items.push({ js: "NW.scanLine()", x: 0, y: 0, w: 6, at: 0.9, anim: "fade", dur: 0.1, move: { at: 1.0, to: { x: 1914 }, dur: 2.6, ease: "power2.out" }, out: 3.7, z: 6 }); }
    const side = theme.dir === "rtl" ? 140 : 1160;
    if (b.card) { const k = b.card; s.items.push(I(`NW.card(${q({ no: ++cardNo, head: esc(k.head || ""), name: esc(k.name), rows: (k.rows || []).map(([a, v]) => [esc(a), esc(v)]) })})`, side, b.num ? 600 : 300, 640, 0.7, theme.dir === "rtl" ? "right" : "left", { dx: theme.dir === "rtl" ? 120 : -120, dur: 0.7, z: 8 })); }
    if (b.meter) { const m = b.meter; s.items.push(I(`NW.meter(${q(esc(m.label))},${clamp01(m.value)},{value:${q(esc(m.text ?? Math.round(clamp01(m.value) * 100) + "%"))},kind:${q(m.kind || "bar")},danger:${!!m.danger},w:900})`, m.kind === "dial" ? (theme.dir === "rtl" ? 120 : 1400) : 120, m.kind === "dial" ? 140 : 820, m.kind === "dial" ? 400 : 900, 0.6, "up", { z: 7 })); }
    if (b.counter) { const k = b.counter; s.items.push(I(`NW.counter(${q(esc(k.label))},${q(esc(k.value))},{size:84})`, theme.dir === "rtl" ? 1400 : 80, 70, null, 0.5, "down", { z: 7 })); }
    if (b.stamp) { const st = typeof b.stamp === "string" ? { text: b.stamp } : b.stamp; s.items.push(I(`NW.stamp(${q(esc(st.text))},{color:${q(st.color || "acc2")}})`, theme.dir === "rtl" ? 200 : 1180, 640, null, 1.0, "pop", { z: 9 })); }
    if (b.note && !cine) s.items.push(I(`NW.note(${q(esc(b.note))},{size:32})`, theme.dir === "rtl" ? 900 : 120, 880, theme.dir === "rtl" ? 900 : null, 0.8, "up"));
    if (b.num) {
      const n = b.num, big = numHtml(n);
      s.items.push({ js: q(`<div style="position:absolute;left:0;top:0;width:1920px;height:1080px;background:linear-gradient(${theme.dir === "rtl" ? 270 : 90}deg,${hexA(ink, .82)} 0%,${hexA(ink, .5)} 40%,${hexA(ink, 0)} 66%)"></div>`), x: 0, y: 0, w: 1920, at: 0.3, anim: "fade", dur: 0.5 });
      s.items.push(I(`NW.num(${q(big)},${q(esc(n.unit || ""))},{align:${q(theme.dir === "rtl" ? "right" : "left")},size:${String(n.big || "").length > 8 ? 150 : 200},tail:${numSep(n) === ","},note:${q(esc(n.note || ""))}})`, theme.dir === "rtl" ? 680 : 140, 330, 1100, 0.5, "up", n.to ? { count: { to: +n.to, dur: 1.4, sep: numSep(n) } } : {}));
    }
    return s;
  };

  function build(n) {
    const beats = edit.scenes[n] || [], total = plan[n].sceneSeconds, shots = [];
    if (!beats.length) { stats.warn.push(`${n}: no shots`); return { total, shots: [{ d: total, fill: C.bg, items: [] }] }; }
    beats.forEach((b, i) => {
      const end = i < beats.length - 1 ? beats[i + 1].t : total, d = +(end - b.t).toFixed(2);
      if (d < Math.min(2.5, S.shot[0] * 0.6)) stats.warn.push(`${n}@${b.t}: very short shot ${d}s`);
      if (d > S.shot[1] * 1.6) stats.warn.push(`${n}@${b.t}: long shot ${d}s`);
      let s;
      if (b.s.startsWith("g:")) { s = graphic(b); stats.g += d; }
      else if (!media[b.s]) { stats.warn.push(`${n}@${b.t}: missing picture ${b.s}`); s = graphic({ s: "g:page" }); stats.g += d; }
      else {
        s = picture(b.s, b, i, d); stats.used.add(b.s); stats.uses[b.s] = (stats.uses[b.s] || 0) + 1;
        if (kind[b.s] === "ai") stats.ai += d; else if (clip[b.s]?.stock) stats.stock += d; else stats.real += d;
        if (i > 0 && beats[i - 1].s === b.s) stats.warn.push(`${n}@${b.t}: same picture twice in a row`);
      }
      shots.push({ d, ...s });
    });
    if (!sleep) stats.moods += moodShots(shots, beats);
    if (chapters[n] && !sleep) {
      // the scene's own first graphic comes after the chapter card, never behind it
      const f = shots[0], own = f.items.filter((it) => /NW\.(dateline|num|timeline|quote|bars|versus|checklist|ladder|meter|counter|title|card|stamp)\(/.test(it.js));
      const out = own.length ? Math.max(1.8, Math.min(3.4, f.d - 2.6)) : Math.min(4.6, f.d - 0.4);
      for (const it of own) if ((it.at || 0) < out) it.at = +(out + 0.1).toFixed(2);
      if (f.d < 5) stats.warn.push(`${n}: first shot under 5 s for the chapter card`);
      f.items.push({ js: q(`<div style="position:absolute;left:0;top:0;width:1920px;height:1080px;background:${hexA(ink, .72)}"></div>`), x: 0, y: 0, w: 1920, at: 0.4, anim: "fade", dur: 0.9, out, z: 39 });
      f.items.push(I(`NW.chapter(${chapterNo[n]},${q(esc(chapters[n]))})`, 0, 380, 1920, 0.6, "fade", { dur: 1.0, out, z: 40 }));
    }
    if (n === "01" && beats.at(-1).s !== "g:title") { // a plan with its own title page already shows the title
      const L = shots[shots.length - 1], tt = edit.title || splitTitle(pub.title || slug);
      // the last shot is a graphic: let it be read first, then cover it, so the title never lies over its text
      const gfx = /^g:/.test(beats.at(-1).s), late = gfx ? Math.max(0.3, plan[n].sceneSeconds - beats.at(-1).t - 2.8) : 0.3;
      L.items = L.items.filter((it) => !/NW\.(card|num|meter|counter|stamp)\(|linear-gradient\((90|270)deg/.test(it.js));
      L.items.push({ js: q(`<div style="position:absolute;left:0;top:0;width:1920px;height:1080px;background:${hexA(ink, gfx ? .95 : .55)}"></div>`), x: 0, y: 0, w: 1920, at: late, anim: "fade", dur: gfx ? 0.5 : 1.0, z: 39 });
      L.items.push(I(`NW.title(${q(esc(tt.l1))},${q(esc(tt.l2 || ""))})`, 0, 400, 1920, late + 0.2, "fade", { dur: gfx ? 0.6 : 1.2, z: 40 }));
    }
    if (n === last && !beats.some((b) => b.s === "g:end")) stats.warn.push(`${n}: no g:end card at the end`);
    if (!cine) shots.forEach((s, k) => { if (k % 3 === 1 && s.tr === "cut") s.tr = "fade"; });
    shots[0].items.unshift({ js: q(BLACK), x: 0, y: 0, w: 1920, at: 0, anim: "none", move: { at: 0.02, to: { opacity: 0 }, dur: 0.9 }, z: 50 });
    return { total, shots };
  }
  const shotJs = (s) => {
    const { overJs, items, ...rest } = s;
    let o = JSON.stringify(rest);
    o = o.slice(0, -1) + (overJs ? `,"over":${overJs}` : "");
    return `${o},"items":[${items.map(({ js, ...it }) => `{"html":${js},${JSON.stringify(it).slice(1)}`).join(",")}]}`;
  };
  const html = (n, { total, shots }) => `<!doctype html>
<!-- ${S.p.displayName}: ${slug}, scene ${n}. Generated by projects/network-auto/build-scenes.mjs from edit.json (edit there, then re-run). -->
<html lang="${(S.lang || "en").slice(0, 2).toLowerCase()}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <link href="${fontLink([theme.f.title, theme.f.text, theme.f.mono])}" rel="stylesheet" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <script src="../../assets/explainer/kit.js"></script>
    <script>window.NW_THEME = ${JSON.stringify(theme)};</script>
    <script src="../../assets/network/nw.js"></script>
    <style>* { margin: 0; padding: 0; box-sizing: border-box; } html, body { width: 1920px; height: 1080px; overflow: hidden; background: #000; }
      #scene-${n} { position: relative; width: 1920px; height: 1080px; overflow: hidden; background: ${C.bg}; }
      #scene-${n}::after { content: ""; position: absolute; inset: 0; z-index: 60; pointer-events: none; opacity: .06; mix-blend-mode: overlay;
        background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>"); }</style>
  </head>
  <body>
    <div id="scene-${n}" data-composition-id="scene-${n}" data-video="${slug}" data-start="0" data-duration="${total}" data-width="1920" data-height="1080" data-fps="30"></div>
    <script>
      document.head.insertAdjacentHTML("beforeend", "<style>" + NW.gradeCSS("scene-${n}") + "</style>");
KIT.scene("scene-${n}", [
${shots.map(shotJs).join(",\n")}
], { fadeOut: ${n === last} });
    </script>
  </body>
</html>
`;
  const lines = [];
  if (keys.length && !only.length) for (const f of readdirSync(out)) if (/^scene-\d\d\.html$/.test(f) && !keys.includes(f.slice(6, 8))) rmSync(path.join(out, f)); // scenes no longer in the plan: else they are rendered after the ending
  for (const n of keys) {
    const b = build(n);
    lines.push(`${n}: ${b.shots.length} shots / ${b.total}s (avg ${(b.total / b.shots.length).toFixed(1)}s)`);
    if (only.length && !only.includes(n)) continue;
    writeFileSync(path.join(out, `scene-${n}.html`), html(n, b));
  }
  for (const [id, k] of Object.entries(stats.uses)) if (k > (sleep ? 2 : 3)) stats.warn.push(`${id} used ${k} times`);
  const all = stats.real + stats.ai + stats.g + stats.stock || 1;
  const realPct = Math.round((100 * stats.real) / all), aiPct = Math.round((100 * stats.ai) / all), stockPct = Math.round((100 * stats.stock) / all), gPct = 100 - realPct - aiPct - stockPct;
  const shotsN = keys.reduce((a, n) => a + (edit.scenes[n] || []).length, 0), mins = (keys.reduce((a, n) => a + plan[n].sceneSeconds, 0) / 60).toFixed(1);
  const summary = `${shotsN} shots · ${mins} min · real ${realPct}% · AI ${aiPct}% · graphics ${gPct}%${stockPct ? ` · stock ${stockPct}%` : ""}${stats.clips ? ` · ${stats.clips} video clips` : ""}${stats.moods ? ` · ${stats.moods} mood shots` : ""} (real ≥ ${S.realMin}% required)`;
  writeFileSync(path.join(proj, "work/build-scenes.txt"), [summary, ...lines, ...stats.warn.map((w) => "⚠ " + w)].join("\n") + "\n");
  return { summary, lines, warn: [...new Set(stats.warn)], realPct, aiPct, used: [...stats.used], clips: stats.clips, realMin: S.realMin };
}
export function splitTitle(t) { const w = String(t).split(/\s+/); const k = Math.ceil(w.length / 2); return { l1: w.slice(0, k).join(" "), l2: w.slice(k).join(" ") }; }

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [slug, ...only] = process.argv.slice(2);
  const b = buildScenes(slug, only);
  console.log(b.lines.join("\n")); console.log(b.summary);
  if (b.warn.length) console.log("⚠ " + b.warn.join("\n⚠ "));
}
