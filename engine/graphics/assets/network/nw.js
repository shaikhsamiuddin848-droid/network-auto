/* Network kit: the themed overlay kit of the shared multi-channel pipeline (projects/network-auto).
   Used ONLY by the NEW portfolio channels. Sits on top of the shot engine in ../explainer/kit.js (KIT.scene).
   It has NO look of its own: every colour, font, the chapter word/style and the RTL direction come from
   window.NW_THEME, which build-scenes.mjs writes from channels/<id>/profile.json → "brand" + "format". So two channels on
   the same engine never share a look (channels/STYLES.md). Never Buried Atlas / Deep Time / Odd Origins / Strange Earth cards.

   NW_THEME = { c: {bg, surf, text, muted, acc, acc2}, f: {title, text, mono}, chapter: "REEL", chapterStyle: "slate", dir: "ltr"|"rtl", name, mark }
   Every function returns an HTML string for a KIT.scene item ({ html, x, y, w, at, anim, ... }) or a shot `over`.
     NW.chapter(n, title)     chapter card in the channel's style (rules|box|stamp|tab|ticket|scroll|bar|plate|slate|frame), 1920 wide
     NW.page()                plain graphics page (shot.over)          NW.title(text, sub)      big title, centred
     NW.num(big, unit, o)     big count-up number (<span class="num">)  NW.note(text)            caption with accent rule
     NW.card(o)               info card {head, name, rows:[[k,v]..], no} (find card / file / postcard / recipe …)
     NW.meter(label, v, o)    gauge 0..1 (o.kind bar|dial|vertical, o.value text, o.marks)
     NW.counter(label, value) big counter plate ("DÍA 12", "ALTITUDE 35,000 FT")
     NW.stamp(text, o)        rubber stamp (o.color = "acc" | "acc2", o.rot)
     NW.bars(items, o)        horizontal bars [[label, value, text]], o.line = {at, label} (break-even line)
     NW.versus(l, r, o)       two columns {title, text} each (FILM vs FACT, THEN vs NOW …)
     NW.checklist(title, items, o)  [[text, state ok|no|wait]]      NW.ladder(items, hi)    ranked ladder [[label, text]]
     NW.dateline(label, pos, o)  ruler with a marker                 NW.timeline(items, o)   [[year, text]]
     NW.onPage(() => html)    the same card for a plain page (light themes: dark text)
     NW.quote(text, by)       NW.credit(text)  NW.recon(text)  NW.scan(img, o) + NW.scanLine()  NW.mark(o)  NW.gradeCSS(id)
*/
(function () {
  const T = window.NW_THEME || {};
  const c = { bg: "#111", surf: "#222", text: "#eee", muted: "#999", acc: "#e8b04b", acc2: "#d2443c", ...(T.c || {}) };
  const lum = (h) => { const n = parseInt(h.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  const light = lum(c.bg) > 0.5;
  // ink = the dark colour (photo shading, text on paper), paper = the light colour (text on photos)
  let ink = light ? c.text : c.bg, paper = light ? c.bg : c.text;
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const f = { title: "Georgia", text: "Arial", mono: "monospace", ...(T.f || {}) };
  const TF = `font-family:'${f.title}',Georgia,serif;`, SF = `font-family:'${f.text}',Arial,sans-serif;`, MF = `font-family:'${f.mono}',monospace;`;
  const rtl = T.dir === "rtl", DIR = `direction:${T.dir || "ltr"};`;
  const NW = { c, light, ink, paper, rgba };
  let uidN = 0; const uid = (p) => p + "_" + (++uidN);
  const full = (svg) => `<svg style="position:absolute;inset:0" width="1920" height="1080" viewBox="0 0 1920 1080">${svg}</svg>`;
  const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const assetBase = () => { const r = document.querySelector("[data-video]"); return r ? `/assets/${r.dataset.video}/` : "/assets/"; };
  let shadow = "text-shadow:0 4px 24px rgba(0,0,0,.75)", onPage = false;
  // Plain graphics pages (NW.page) of a LIGHT theme: the page itself is light, so text turns dark and plates turn white.
  // On photos nothing changes. Accents that are too pale for a light page (mint, orange) are darkened.
  const deepen = (h) => { let n = parseInt(h.slice(1), 16), a = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; const L = () => (0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]) / 255; for (let i = 0; i < 12 && L() > 0.4; i++) a = a.map((v) => v * 0.9); return "#" + a.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""); };
  NW.onPage = (fn) => { if (!light) return fn(); const keep = [ink, paper, shadow, c.acc, c.acc2];
    [ink, paper, shadow, c.acc, c.acc2, onPage] = ["#ffffff", c.text, "", deepen(c.acc), deepen(c.acc2), true];
    try { return fn(); } finally { [ink, paper, shadow, c.acc, c.acc2] = keep; onPage = false; } };

  NW.chapter = (n, title, o = {}) => {
    const word = o.word ?? T.chapter ?? "", style = o.style || T.chapterStyle || "rules", label = word ? `${word} ${rtl ? n : ROMAN[n] || n}` : String(n).padStart(2, "0");
    const lab = `<div style="${MF}font-size:28px;letter-spacing:.45em;padding-left:.45em;color:${c.acc}">${label}</div>`;
    const ttl = (sz = 96, col = paper) => `<div style="${TF}${DIR}font-size:${o.size || sz}px;line-height:1.1;color:${col};${shadow}">${title}</div>`;
    const W = 1920;
    if (style === "box") return `<div style="width:${W}px;display:flex;justify-content:center"><div style="border:4px solid ${c.acc};padding:28px 70px 34px;text-align:center;background:${rgba(ink, .55)}">${lab}<div style="height:18px"></div>${ttl()}</div></div>`;
    if (style === "stamp") return `<div style="width:${W}px;text-align:center"><div style="display:inline-block;transform:rotate(-4deg);border:8px double ${c.acc2};padding:18px 60px;color:${c.acc2};${MF}font-size:30px;letter-spacing:.4em">${label}</div><div style="height:26px"></div>${ttl()}</div>`;
    if (style === "tab") return `<div style="width:${W}px;display:flex;justify-content:center"><div style="text-align:${rtl ? "right" : "left"}"><div style="display:inline-block;background:${c.acc};color:${ink};${MF}font-size:26px;letter-spacing:.3em;padding:10px 26px;border-radius:10px 10px 0 0">${label}</div><div style="background:${c.surf};padding:30px 60px;border-radius:0 12px 12px 12px;box-shadow:0 20px 60px rgba(0,0,0,.6)">${ttl(88, light ? c.text : paper)}</div></div></div>`;
    if (style === "ticket") return `<div style="width:${W}px;display:flex;justify-content:center"><div style="display:flex;align-items:stretch;background:${c.acc};color:${ink};border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.6)"><div style="padding:30px 34px;${MF}font-size:30px;letter-spacing:.2em;border-${rtl ? "left" : "right"}:4px dashed ${rgba(ink, .55)};display:flex;align-items:center">${label}</div><div style="padding:30px 60px;${TF}${DIR}font-size:84px;line-height:1.1">${title}</div></div></div>`;
    if (style === "scroll") return `<div style="width:${W}px;display:flex;justify-content:center"><div style="text-align:center;padding:36px 90px;background:linear-gradient(90deg,${rgba(c.surf, 0)},${rgba(c.surf, .92)} 12%,${rgba(c.surf, .92)} 88%,${rgba(c.surf, 0)});border-top:3px solid ${c.acc};border-bottom:3px solid ${c.acc}">${lab}<div style="height:16px"></div>${ttl(90, light ? c.text : paper)}</div></div>`;
    if (style === "bar") return `<div style="width:${W}px;display:flex;justify-content:${rtl ? "flex-end" : "flex-start"};padding:0 140px"><div style="border-${rtl ? "right" : "left"}:14px solid ${c.acc};padding:10px 40px;background:${rgba(ink, .7)}">${lab}<div style="height:12px"></div>${ttl(92)}</div></div>`;
    if (style === "plate") return `<div style="width:${W}px;display:flex;justify-content:center"><div style="text-align:center;padding:30px 70px 36px;border:2px solid ${rgba(paper, .7)};outline:2px solid ${rgba(paper, .35)};outline-offset:10px;background:${rgba(ink, .5)}">${lab}<div style="height:16px"></div>${ttl()}</div></div>`;
    if (style === "slate") { let st = ""; for (let i = 0; i < 9; i++) st += `<div style="flex:1;background:${i % 2 ? paper : ink};transform:skewX(-30deg)"></div>`;
      return `<div style="width:${W}px;display:flex;justify-content:center"><div style="width:1100px;background:${rgba(ink, .85)};border:3px solid ${paper}"><div style="display:flex;height:46px;overflow:hidden;border-bottom:3px solid ${paper}">${st}</div><div style="padding:26px 50px 34px;text-align:center">${lab}<div style="height:14px"></div>${ttl(88)}</div></div></div>`; }
    if (style === "frame") return `<div style="width:${W}px;display:flex;justify-content:center"><div style="text-align:center;padding:40px 80px;border:3px solid ${c.acc};border-radius:4px;box-shadow:inset 0 0 0 12px ${rgba(ink, .6)},inset 0 0 0 15px ${c.acc2};background:${rgba(ink, .55)}">${lab}<div style="height:16px"></div>${ttl()}</div></div>`;
    const rule = `<div style="width:900px;margin:0 auto;border-top:2px solid ${c.acc};border-bottom:1px solid ${c.acc};height:6px"></div>`;
    return `<div style="width:${W}px;text-align:center">${lab}<div style="margin-top:24px">${rule}</div><div style="margin:20px 0 24px">${ttl(100)}</div>${rule}</div>`;
  };

  NW.page = () => { const g = uid("pg");
    return full(`<defs><radialGradient id="${g}" cx="50%" cy="42%" r="80%"><stop offset="0%" stop-color="${c.surf}"/><stop offset="100%" stop-color="${c.bg}"/></radialGradient></defs><rect width="1920" height="1080" fill="url(#${g})"/>`); };

  NW.title = (text, sub, o = {}) => `<div style="width:1920px;text-align:center;${DIR}">
      <div style="${TF}font-size:${o.size || 120}px;color:${o.color || paper};line-height:1.08;${shadow}">${text}</div>
      ${sub ? `<div style="${TF}font-size:${Math.round((o.size || 120) * .55)}px;color:${c.acc};margin-top:14px;${shadow}">${sub}</div>` : ""}</div>`;

  // "130 كم" must read right to left; commas and letters with tails need more room above the unit line
  const plain = (h) => String(h).replace(/<[^>]*>/g, ""), ARAB = /[\u0600-\u06ff]/;
  NW.num = (big, unit, o = {}) => `<div style="text-align:${o.align || "center"};${DIR}">
      <div style="${MF}font-weight:500;font-size:${o.size || 210}px;line-height:.95;color:${c.acc};letter-spacing:${ARAB.test(plain(big)) ? 0 : "-.03em"};white-space:nowrap;direction:${rtl && ARAB.test(plain(big)) ? "rtl" : "ltr"};${rtl && o.align === "left" ? "text-align:right;" : ""}${shadow}">${big}</div>
      ${unit ? `<div style="${TF}font-size:${o.unit || 52}px;color:${paper};margin-top:${ARAB.test(plain(big)) ? 80 : /,/.test(plain(big)) || o.tail ? 46 : 16}px;${shadow}">${unit}</div>` : ""}
      ${o.note ? `<div style="${SF}font-size:30px;color:${light && !onPage ? c.surf : c.muted};margin-top:12px">${o.note}</div>` : ""}</div>`;

  NW.note = (text, o = {}) => `<div style="display:inline-block;${DIR}${o.w ? `width:${o.w}px;` : "white-space:nowrap;"}border-${rtl ? "right" : "left"}:5px solid ${c.acc};padding:6px 22px 8px;background:linear-gradient(${rtl ? 270 : 90}deg,${rgba(ink, .82)},${rgba(ink, 0)})">
      <div style="${SF}font-weight:600;font-size:${o.size || 36}px;line-height:1.3;color:${paper};text-shadow:0 2px 10px rgba(0,0,0,.8)">${text}</div></div>`;

  NW.card = (o = {}) => `<div style="${DIR}width:${o.w || 640}px;background:${rgba(paper, .95)};border-${rtl ? "right" : "left"}:9px solid ${c.acc};padding:20px 28px 22px;box-shadow:0 18px 50px rgba(0,0,0,.6)">
      <div style="${MF}font-size:20px;letter-spacing:.25em;color:${rgba(ink, .65)}">${o.head || ""}${o.no ? ` · ${String(o.no).padStart(2, "0")}` : ""}</div>
      <div style="${TF}font-size:${o.size || 46}px;line-height:1.12;color:${ink};margin-top:10px">${o.name || ""}</div>
      ${(o.rows || []).length ? `<div style="height:2px;background:${c.acc2};opacity:.7;margin:14px 0 12px"></div>` : ""}
      ${(o.rows || []).filter(([, v]) => v).map(([k, v]) => `<div style="display:flex;gap:18px;${SF}font-size:27px;line-height:1.35;color:${ink}"><span style="${MF}font-size:18px;letter-spacing:.15em;color:${rgba(ink, .6)};min-width:110px;padding-top:6px">${k}</span><span>${v}</span></div>`).join("")}</div>`;

  NW.meter = (label, v = 0.5, o = {}) => {
    const val = Math.max(0, Math.min(1, +v || 0)), txt = o.value ?? Math.round(val * 100) + "%", kind = o.kind || "bar", col = o.danger ? c.acc2 : c.acc;
    if (kind === "dial") { const a = -120 + 240 * val, R = 150; const arc = (p, s) => { const t = (-120 + 240 * p - 90) * Math.PI / 180; return `${s}${200 + R * Math.cos(t)} ${200 + R * Math.sin(t)}`; };
      return `<div style="width:400px;text-align:center"><svg width="400" height="320" viewBox="0 0 400 320"><path d="${arc(0, "M")} A${R} ${R} 0 1 1 ${arc(1, "").trim()}" fill="none" stroke="${rgba(paper, .25)}" stroke-width="26" stroke-linecap="round"/>
        <path d="${arc(0, "M")} A${R} ${R} 0 ${val > 0.75 ? 1 : 0} 1 ${arc(val, "").trim()}" fill="none" stroke="${col}" stroke-width="26" stroke-linecap="round"/>
        <line x1="200" y1="200" x2="${200 + 118 * Math.cos((a - 90) * Math.PI / 180)}" y2="${200 + 118 * Math.sin((a - 90) * Math.PI / 180)}" stroke="${paper}" stroke-width="8" stroke-linecap="round"/><circle cx="200" cy="200" r="16" fill="${paper}"/>
        <text x="200" y="300" text-anchor="middle" font-family="${f.mono}" font-size="54" fill="${paper}">${txt}</text></svg>
        <div style="${MF}${DIR}font-size:26px;letter-spacing:.25em;color:${paper};${shadow}">${label}</div></div>`; }
    if (kind === "vertical") return `<div style="display:flex;align-items:flex-end;gap:26px;${DIR}"><div style="position:relative;width:70px;height:600px;border:4px solid ${paper};border-radius:12px;overflow:hidden;background:${rgba(ink, .5)}"><div style="position:absolute;left:0;right:0;bottom:0;height:${val * 100}%;background:${col}"></div>${(o.marks || []).map(([p, t]) => `<div style="position:absolute;left:0;right:0;bottom:${p * 100}%;border-top:2px dashed ${paper}"></div>`).join("")}</div>
        <div><div style="${MF}font-size:72px;color:${col};direction:ltr;${shadow}">${txt}</div><div style="${MF}font-size:26px;letter-spacing:.2em;color:${paper};${shadow}">${label}</div></div></div>`;
    return `<div style="width:${o.w || 1100}px;${DIR}"><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px"><span style="${MF}font-size:28px;letter-spacing:.25em;color:${paper};${shadow}">${label}</span><span style="${MF}font-size:64px;color:${col};direction:ltr;${shadow}">${txt}</span></div>
      <div style="position:relative;height:40px;border:3px solid ${paper};border-radius:22px;background:${rgba(ink, .55)};overflow:hidden"><div style="position:absolute;${rtl ? "right" : "left"}:0;top:0;bottom:0;width:${val * 100}%;background:${col};border-radius:20px"></div></div>
      ${(o.marks || []).length ? `<div style="position:relative;height:40px">${o.marks.map(([p, t]) => `<div style="position:absolute;${rtl ? "right" : "left"}:${p * 100}%;top:6px;${MF}font-size:20px;color:${paper};transform:translateX(${rtl ? 50 : -50}%)">▲ ${t}</div>`).join("")}</div>` : ""}</div>`;
  };

  NW.counter = (label, value, o = {}) => `<div style="display:inline-block;${DIR}background:${rgba(ink, .8)};border:3px solid ${c.acc};padding:18px 40px 22px;text-align:center;box-shadow:0 16px 50px rgba(0,0,0,.6)">
      <div style="${MF}font-size:${o.lsize || 26}px;letter-spacing:.35em;color:${c.acc}">${label}</div>
      <div style="${MF}font-size:${o.size || 110}px;line-height:1;color:${paper};margin-top:8px;direction:ltr;white-space:nowrap">${value}</div>
      ${o.note ? `<div style="${SF}font-size:26px;color:${c.muted};margin-top:8px">${o.note}</div>` : ""}</div>`;

  NW.stamp = (text, o = {}) => { const col = o.color === "acc" ? c.acc : c.acc2;
    return `<div style="display:inline-block;transform:rotate(${o.rot ?? -8}deg);border:${o.size ? 6 : 9}px solid ${col};border-radius:12px;padding:12px 42px;${MF}font-weight:700;font-size:${o.size || 72}px;letter-spacing:.12em;color:${col};${DIR}background:${rgba(ink, .25)};box-shadow:inset 0 0 0 4px ${rgba(col, .35)};white-space:nowrap">${text}</div>`; };

  NW.bars = (items, o = {}) => { const max = Math.max(...items.map((x) => +x[1] || 0), o.line?.at || 0) || 1, W = o.w || 1500;
    return `<div style="width:${W}px;${DIR}">${o.title ? `<div style="${TF}font-size:54px;color:${paper};margin-bottom:26px;${shadow}">${o.title}</div>` : ""}
      <div style="position:relative">${items.map(([l, v, t], i) => `<div style="display:flex;align-items:center;gap:22px;margin:16px 0"><div style="${SF}font-weight:600;font-size:30px;color:${paper};width:330px;${rtl ? "text-align:left" : "text-align:right"};white-space:nowrap;overflow:hidden">${l}</div>
        <div style="flex:1;position:relative;height:54px"><div style="position:absolute;${rtl ? "right" : "left"}:0;top:0;bottom:0;width:${(100 * (+v || 0)) / max}%;background:${i === (o.hi ?? 0) ? c.acc : rgba(paper, .55)};border-radius:6px"></div>
        <div style="position:absolute;${rtl ? "right" : "left"}:calc(${(100 * (+v || 0)) / max}% + 14px);top:6px;${MF}font-size:34px;color:${paper};white-space:nowrap;direction:ltr">${t ?? v}</div></div></div>`).join("")}
      ${o.line ? `<div style="position:absolute;top:-10px;bottom:-10px;${rtl ? "right" : "left"}:calc(352px + (100% - 352px) * ${o.line.at / max});border-${rtl ? "right" : "left"}:4px dashed ${c.acc2}"><div style="position:absolute;top:-36px;${rtl ? "right" : "left"}:8px;${MF}font-size:22px;color:${c.acc2};white-space:nowrap">${o.line.label || ""}</div></div>` : ""}</div></div>`; };

  NW.versus = (l, r, o = {}) => { const col = (x, side) => `<div style="flex:1;background:${rgba(ink, .72)};border-top:10px solid ${side ? c.acc2 : c.acc};padding:30px 40px 36px">
      <div style="${MF}font-size:30px;letter-spacing:.3em;color:${side ? c.acc2 : c.acc}">${x.title || ""}</div><div style="${SF}${DIR}font-size:40px;line-height:1.3;color:${paper};margin-top:16px">${x.text || ""}</div></div>`;
    return `<div style="width:${o.w || 1600}px;display:flex;gap:40px;${DIR}">${col(l || {}, 0)}${col(r || {}, 1)}</div>`; };

  NW.checklist = (title, items, o = {}) => `<div style="width:${o.w || 1300}px;${DIR}background:${rgba(ink, .8)};border:3px solid ${rgba(paper, .5)};padding:34px 50px">
      ${title ? `<div style="${MF}font-size:30px;letter-spacing:.3em;color:${c.acc};margin-bottom:20px">${title}</div>` : ""}
      ${items.map(([t, s], i) => `<div style="display:flex;align-items:center;gap:26px;margin:14px 0;opacity:${s === "wait" ? .55 : 1}"><div style="width:52px;height:52px;flex:none;border:4px solid ${s === "no" ? c.acc2 : c.acc};display:grid;place-items:center;${MF}font-size:36px;color:${s === "no" ? c.acc2 : c.acc}">${s === "ok" ? "✓" : s === "no" ? "✗" : i + 1}</div><div style="${SF}font-size:40px;line-height:1.25;color:${paper}">${t}</div></div>`).join("")}</div>`;

  NW.ladder = (items, hi = 0, o = {}) => `<div style="width:${o.w || 1200}px;${DIR}">${items.map(([l, t], i) => `<div style="display:flex;align-items:center;gap:26px;margin:${items.length > 8 ? 8 : 12}px 0;padding:${items.length > 8 ? 7 : 14}px 28px;background:${i === hi ? c.acc : rgba(ink, .72)};border-radius:8px;transform:translateX(${rtl ? -i * 22 : i * 22}px)">
      <div style="${MF}font-size:${items.length > 8 ? 34 : 46}px;width:90px;color:${i === hi ? ink : c.acc};direction:ltr">${l}</div><div style="${SF}font-weight:600;font-size:${items.length > 8 ? 30 : 38}px;color:${i === hi ? ink : paper}">${t}</div></div>`).join("")}</div>`;

  NW.dateline = (label, pos = 0.5, o = {}) => { const w = 1600, x0 = 160, mx = x0 + Math.max(0, Math.min(1, pos)) * w;
    let ticks = ""; for (let i = 0; i <= 40; i++) ticks += `<div style="position:absolute;left:${x0 + (i / 40) * w}px;top:${i % 5 ? 70 : 62}px;width:2px;height:${i % 5 ? 10 : 18}px;background:${paper};opacity:.6"></div>`;
    return `<div style="position:relative;width:1920px;height:130px"><div style="position:absolute;left:${x0}px;top:79px;width:${w}px;height:2px;background:${paper};opacity:.75"></div>${ticks}
      ${o.left ? `<div style="position:absolute;left:${x0}px;top:98px;${MF}font-size:20px;letter-spacing:.2em;color:${c.muted}">${o.left}</div>` : ""}${o.right ? `<div style="position:absolute;right:${1920 - x0 - w}px;top:98px;${MF}font-size:20px;letter-spacing:.2em;color:${c.muted}">${o.right}</div>` : ""}
      <div style="position:absolute;left:${mx - 14}px;top:65px;width:28px;height:28px;border-radius:50%;background:${c.acc};box-shadow:0 0 22px ${c.acc}"></div>
      <div style="position:absolute;left:${Math.min(Math.max(mx - 400, 40), 1080)}px;width:800px;top:0;text-align:center;${MF}${DIR}font-size:32px;letter-spacing:.15em;color:${paper};${onPage ? "" : "text-shadow:0 2px 10px #000"}">${label}</div></div>`; };

  NW.timeline = (items, o = {}) => { const w = o.w || 1500, n = items.length, step = w / (n - 1 || 1);
    return `<div style="position:relative;width:${w}px;height:300px;direction:ltr"><div style="position:absolute;left:0;right:0;top:110px;height:3px;background:${rgba(paper, .6)}"></div>
      ${items.map(([l, t], i) => { const x = rtl ? w - i * step : i * step; return `<div style="position:absolute;left:${x - 150}px;top:0;width:300px;text-align:center">
        <div style="${MF}font-size:44px;line-height:1;color:${i === o.hi ? c.acc : paper}">${l}</div>
        <div style="margin:${i === o.hi ? 30 : 34}px auto 0;width:${i === o.hi ? 28 : 18}px;height:${i === o.hi ? 28 : 18}px;border-radius:50%;background:${i === o.hi ? c.acc : c.muted}"></div>
        <div style="${SF}${DIR}font-size:28px;line-height:1.25;color:${light ? c.text : c.muted};margin-top:22px">${t}</div></div>`; }).join("")}</div>`; };

  NW.quote = (text, by) => `<div style="width:1500px;text-align:center;${DIR}"><div style="${TF}font-size:130px;line-height:.55;color:${c.acc}">${rtl ? "”" : "“"}</div>
      <div style="${TF}font-size:56px;line-height:1.32;color:${light ? c.text : paper}">${text}</div>
      ${by ? `<div style="${MF}font-size:24px;letter-spacing:.2em;color:${light ? c.muted : c.muted};margin-top:34px">${by}</div>` : ""}</div>`;

  NW.credit = (text) => `<div style="${MF}font-size:19px;color:${paper};opacity:.75;text-shadow:0 1px 4px #000;white-space:nowrap;letter-spacing:.04em;direction:ltr">${text}</div>`;
  NW.recon = (text) => `<div style="${MF}font-size:19px;letter-spacing:.2em;color:${paper};opacity:.9;border:1px solid ${c.acc};padding:4px 12px;white-space:nowrap;background:${rgba(ink, .45)}">${text || T.reconLabel || "AI RECONSTRUCTION"}</div>`;
  NW.scan = (img, o = {}) => `<div style="position:relative;width:1920px;height:1080px">
      <div style="position:absolute;inset:0;background:url(${assetBase()}${img}) ${o.pos || "center"}/cover;filter:grayscale(1) contrast(1.5) brightness(.75)"></div>
      <div style="position:absolute;inset:0;background:${c.acc};mix-blend-mode:color"></div>
      <div style="position:absolute;inset:0;background-image:radial-gradient(${rgba(c.acc, .6)} 1.6px,transparent 1.9px);background-size:8px 8px"></div>
      <div style="position:absolute;left:60px;bottom:60px;${MF}font-size:22px;letter-spacing:.3em;color:${c.acc}">${o.label || "SCAN"}</div></div>`;
  NW.scanLine = () => `<div style="width:6px;height:1080px;background:${c.acc};box-shadow:0 0 30px 10px ${rgba(c.acc, .7)}"></div>`;
  NW.mark = (o = {}) => `<div style="display:inline-flex;flex-direction:column;align-items:center;gap:18px"><div style="width:${120 * (o.size || 1)}px;height:${120 * (o.size || 1)}px;border-radius:50%;border:6px solid ${c.acc};display:grid;place-items:center;${TF}font-size:${54 * (o.size || 1)}px;color:${paper}">${(T.mark || T.name || "•").slice(0, 2)}</div>
      <div style="${TF}${DIR}font-size:${76 * (o.size || 1)}px;letter-spacing:.04em;color:${paper};white-space:nowrap">${T.name || ""}</div></div>`;
  NW.gradeCSS = (id) => `#${id} .photo{filter:${T.grade || "saturate(1.02) contrast(1.05)"}} #${id} .vig{background:radial-gradient(ellipse at center,rgba(0,0,0,0) 58%,${rgba(ink, .5)} 100%)}`;
  NW.font = (role) => ({ title: TF, text: SF, mono: MF }[role]);
  window.NW = NW;
})();
