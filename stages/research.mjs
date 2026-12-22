// Stage "research" (Network Auto): what the Claude gate writes the script from. Modes by engine (engines.mjs "research"):
//  wiki  – English Wikipedia (richest) + the same article in the channel's own language edition + readable reference pages
//  news  – Google News RSS in the channel's language/region (last days) + the pages behind it (jina reader) + Wikipedia background
//  none  – fiction (E5 drama): no research, only the channel rules
// → research/*.txt|*.md + research/sources.json (+ research/facts.md with a free LLM). Claude checks the script against the RAW files.
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { dirOf, topicOf, wikiApi, ask, logTo, fetchMd, webSearch, llmAvailable, curl, spec, LANGS } from "../lib.mjs";

const BAD = /ancient-origins|ancientorigins|gaia\.com|historicmysteries|curiosmos|wikipedia\.org|wikimedia|youtube\.com|tiktok|instagram|facebook|pinterest|reddit|x\.com|twitter\.com|books\.google|worldcat|amazon\.|quora|fandom\.com/i;
const PAYWALL = /doi\.org|wiley|springer|elsevier|sciencedirect|tandfonline|jstor|ft\.com|wsj\.com|bloomberg\.com/i;

export default async function research(slug) {
  const t = topicOf(slug); if (!t) throw new Error(`${slug} is not in queue.json`);
  const S = spec(slug), L = LANGS[S.lang] || LANGS.EN, log = logTo(slug, "research");
  const dir = path.join(dirOf(slug), "research"); mkdirSync(dir, { recursive: true });
  const sources = [], seen = new Set();
  if (S.e.research === "none") {
    writeFileSync(path.join(dir, "sources.json"), "[]");
    writeFileSync(path.join(dir, "facts.md"), `# ${t.topic}\n\nOriginal fiction for ${S.p.displayName}: no research. Claude writes from channels/${S.ch}/rules.md.\n`);
    log("fiction channel: no research needed"); return { sources: 0, fiction: true };
  }
  const keepWiki = (title, wiki) => {
    const j = wikiApi({ action: "query", prop: "extracts|info|langlinks", explaintext: 1, inprop: "url", redirects: 1, lllang: L.wiki === "en" ? "fr" : L.wiki, titles: title }, wiki);
    const pg = Object.values(j.query.pages)[0];
    if (!pg || !pg.extract || pg.extract.length < 600 || seen.has(pg.fullurl)) return null;
    const id = `S${sources.length + 1}`, f = `wiki-${wiki}-${sources.length + 1}.txt`;
    writeFileSync(path.join(dir, f), `${pg.title}\n${pg.fullurl}\n\n${pg.extract.replace(/\n== (See also|References|External links|Further reading|Notes|Bibliography|حوالہ جات|मूल्य|Referencias|Einzelnachweise|Références|Referências|Kaynakça|তথ্যসূত্র|المراجع) ==[\s\S]*$/, "").slice(0, 60000)}`);
    sources.push({ id, kind: "wikipedia", lang: wiki, title: pg.title, url: pg.fullurl, file: f }); seen.add(pg.fullurl);
    log(`✓ ${id} Wikipedia ${wiki}: ${pg.title} (${pg.extract.length} chars)`);
    return pg;
  };
  const keep = (u, title, md, kind = "web") => {
    if (!SCREEN && SHOWBIZ.test(title)) return;
    if (sources.some((x) => x.title.slice(0, 50).toLowerCase() === title.slice(0, 50).toLowerCase())) return;
    const id = `S${sources.length + 1}`, f = `${kind}-${sources.length + 1}.md`;
    writeFileSync(path.join(dir, f), `${title}\n${u}\n\n${md.slice(0, 24000)}`);
    sources.push({ id, kind, title, url: u, file: f }); seen.add(u);
    log(`✓ ${id} ${title.slice(0, 70)} · ${u}`);
  };
  const titleOf = (md, u) => (md.match(/^Title:\s*(.+)$/m) || md.match(/^#\s+(.+)$/m) || [, u])[1].trim().slice(0, 140);
  const KEYS = [...new Set(String(t.topic).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !/^(what|when|where|which|their|about|after|from|with|that|this|story|inside|really|truth|real)$/.test(w)))];
  const onTopic = (md) => { const low = md.toLowerCase(); return !KEYS.length || KEYS.reduce((a, k) => a + (low.split(k).length - 1), 0) >= 3; };
  const looksOk = (md) => md && md.length > 2000 && !/captcha|access denied|are you a robot|enable javascript|subscribe to continue|404 not found|page not found/i.test(md.slice(0, 3000)) && onTopic(md);
  const SCREEN = /film|movie|cinema|drama|serial|series|tv|box office|streaming|anime|k-?pop|hallyu/i.test(`${S.p.niche} ${S.p.angle}`);
  const SHOWBIZ = /bollywood|box ?office|boxoffice|movie|film|trailer|imdb|celebrity|actor|actress|hrithik|cinema/i;
  const tryPage = async (u, title, kind) => { if (seen.has(u) || BAD.test(u) || (!SCREEN && SHOWBIZ.test(`${u} ${title || ""}`))) return; seen.add(u); try { const md = await fetchMd(u); if (looksOk(md)) keep(u, title || titleOf(md, u), md, kind); } catch (e) { log("· skip", u, e.message.slice(0, 80)); } };
  const want = t.webSources || (S.e.research === "news" ? 7 : 5);

  // 1. pages listed on the topic (queue.json "urls"): always first
  for (const u of t.urls || []) await tryPage(u, null, "web");
  // 2. news: Google News RSS (the channel's region + English for international stories)
  if (S.e.research === "news") {
    for (const [hl, gl, ceid] of [L.news, ...(S.lang === "EN" ? [] : [LANGS.EN.news])]) {
      let xml = "";
      try { xml = curl(`https://news.google.com/rss/search?q=${encodeURIComponent(t.newsQuery || t.topic)}+when:7d&hl=${hl}&gl=${gl}&ceid=${ceid}`); } catch { log("· news search failed", hl); continue; }
      const items = [...xml.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>[\s\S]*?<pubDate>([\s\S]*?)<\/pubDate>/g)].slice(0, 12);
      log(`· Google News ${hl}: ${items.length} stories`);
      for (const [, title, link, date] of items) {
        if (sources.filter((s) => s.kind === "news").length >= want) break;
        await tryPage(link.trim(), `${title.replace(/<!\[CDATA\[|\]\]>/g, "").trim()} (${date.trim().slice(5, 16)})`, "news");
      }
    }
  }
  // 3. Wikipedia: English article(s) + the channel-language article
  let titles = t.wiki || [];
  // search with the subject only ("Mohenjo-daro and Harappa: who lived there" → "Mohenjo-daro and Harappa"); films / albums / games only on screen channels
  const screen = /film|movie|cinema|drama|serial|series|tv|box office|streaming|anime|k-?pop|hallyu/i.test(`${S.p.niche} ${S.p.angle}`);
  const NOT = /\((\d{4} )?(film|TV series|miniseries|novel|album|song|band|video game|soundtrack|play|musical|EP)\)|disambiguation/i;
  if (!titles.length) {
    const q = String(t.topic).split(/[:—–]| - |\?/)[0].trim() || t.topic;
    try { titles = wikiApi({ action: "query", list: "search", srsearch: q, srlimit: 8 }).query.search.map((s) => s.title).filter((x) => screen || !NOT.test(x)).slice(0, S.e.research === "news" ? 1 : 3); } catch (e) { log("✗ Wikipedia search failed:", e.message.slice(0, 160)); titles = []; }
    if (!titles.length) log(`· Wikipedia search "${q}": nothing found`);
  }
  for (const title of titles) {
    const pg = keepWiki(title, "en");
    const ll = pg?.langlinks?.[0]?.["*"];
    if (ll && L.wiki !== "en" && !sources.some((s) => s.lang === L.wiki)) { try { keepWiki(ll, L.wiki); } catch {} }
  }
  // 4. web search (PC only: OmniRoute) for evergreen topics
  for (const q of t.webQueries || [`${t.topic} explained`, `${t.topic} investigation report`]) {
    if (sources.filter((s) => s.kind !== "wikipedia").length >= want) break;
    for (const h of (await webSearch(q, 6)).filter((h) => h.url && !BAD.test(h.url)).slice(0, 2)) await tryPage(h.url, h.title, "web");
  }
  // 5. readable reference pages of the English articles
  for (const s of sources.filter((x) => x.kind === "wikipedia" && x.lang === "en")) {
    if (sources.filter((x) => x.kind !== "wikipedia").length >= want) break;
    let links = [];
    try { links = [...new Set((Object.values(wikiApi({ action: "query", prop: "extlinks", ellimit: 500, redirects: 1, titles: s.title }).query.pages)[0].extlinks || []).map((l) => l["*"].replace(/^\/\//, "https://")))]; } catch {}
    links = links.filter((u) => /^https?:/.test(u) && !BAD.test(u) && !/archive\.org|web\.archive/.test(u)).sort((a, b) => (PAYWALL.test(a) ? 1 : 0) - (PAYWALL.test(b) ? 1 : 0) || (/\.gov|\.edu|ac\.uk|bbc\.|reuters|apnews|theguardian|nytimes|ntsb|bea\.aero|icao|britannica|smithsonian|nationalgeographic|nasa|esa\.int|dawn\.com|thehindu|aljazeera/i.test(b) ? 1 : 0) - (/\.gov|\.edu|ac\.uk|bbc\.|reuters|apnews|theguardian|nytimes|ntsb|bea\.aero|icao|britannica|smithsonian|nationalgeographic|nasa|esa\.int|dawn\.com|thehindu|aljazeera/i.test(a) ? 1 : 0));
    log(`· ${links.length} reference links in "${s.title}"`);
    let tried = 0;
    for (const u of links) { if (sources.filter((x) => x.kind !== "wikipedia").length >= want || tried++ >= 16) break; await tryPage(u, null, "web"); }
  }
  writeFileSync(path.join(dir, "sources.json"), JSON.stringify(sources, null, 1));
  if (sources.length < 2) throw new Error(`only ${sources.length} source(s): add "wiki" titles or "urls" to this video in queue.json, then Run again`);
  if (!llmAvailable()) {
    writeFileSync(path.join(dir, "facts.md"), `# Research: ${t.topic}\n\nNo free LLM here: Claude writes the script straight from the raw sources.\n\n${sources.map((s) => `- ${s.id} ${s.title}: ${s.url}`).join("\n")}\n`);
    log(`research done: ${sources.length} sources`); return { sources: sources.length, facts: false };
  }
  const facts = [];
  for (const s of sources) {
    const text = readFileSync(path.join(dir, s.file), "utf8").slice(0, 24000);
    try {
      const out = await ask(`Source ${s.id}: "${s.title}" (${s.url})\n\n${text}\n\n---\nList the 20–40 most important CONCRETE facts in this source about: ${t.topic}. Dates, numbers with units, names, places, what happened in order, causes, findings, what changed after, open questions. Write them in English. One fact per line, starting with "- [${s.id}] ". Copy numbers exactly. Nothing that is not in the source.`, { system: "You extract facts from a source text. Never add outside knowledge." });
      facts.push(`## ${s.id} ${s.title}\n${s.url}\n${out.split("\n").filter((l) => /^\s*-\s*\[S\d+\]/.test(l)).join("\n")}`);
      log(`✓ facts from ${s.id}`);
    } catch (e) { log(`· no facts from ${s.id}: ${e.message.slice(0, 100)}`); }
  }
  writeFileSync(path.join(dir, "facts.md"), `# Research: ${t.topic}\n\n${facts.join("\n\n")}\n`);
  log(`research done: ${sources.length} sources → research/facts.md`);
  return { sources: sources.length, facts: true };
}
