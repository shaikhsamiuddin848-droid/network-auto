// The 8 ENGINE templates of the 100-channel network (portfolio.csv "engine" column). An engine = how a video is BUILT
// (length, scene count, shot pace, real-material share, research mode, AI-still style, which kit graphics exist, script shape).
// What a viewer SEES (colours, fonts, chapter word, signature graphics) comes from each channel's profile.json "brand" + "format":
// two channels on one engine never look alike. Numbers here are defaults; channels/<id>/profile.json may override them.
//
// Kit graphics (graphics/assets/network/nw.js, themed per channel):
//   on a picture: note · num · card · meter · counter · stamp · scan          full-screen graphics: g:num g:dateline g:timeline g:quote
//   g:bars (scoreboard) · g:versus (two columns) · g:checklist · g:ladder · g:meter · g:counter · g:title · g:end
const BASE = {
  research: "wiki", // wiki = Wikipedia (English + the channel's language) + the pages they cite · news = Google News (last 14 days) + Wikipedia
  people: "Never an AI image of a real or named person (no faces of real people): real people only from archive photos, statues, portraits. Anonymous people only small, as silhouettes or from behind (\"no faces\").",
  graphics: ["num", "note", "card", "meter", "counter", "stamp", "scan", "g:num", "g:dateline", "g:timeline", "g:quote", "g:bars", "g:versus", "g:checklist", "g:ladder", "g:meter", "g:counter", "g:title", "g:end"],
};
export const ENGINES = {
  E1: { ...BASE, id: "E1", name: "Doc-VO", what: "voiceover documentary: real material + photoreal AI stills + the channel's signature graphics",
    wpm: 150, words: [1700, 2800], scenes: [12, 20], minutes: [12, 18], shot: [5, 7], realMin: 33, renders: [20, 45],
    style: "cinematic documentary still, photorealistic, natural light, highly detailed, no text, no watermark, no identifiable people",
    shape: "cold open (first 30 s: the most striking true moment + one surprising fact + the question; no greeting) → context → the story in order with a fresh question or reveal every 2–3 minutes → what it changed / what we still do not know → a quiet memorable last line (at most one short subscribe line)." },
  E2: { ...BASE, id: "E2", name: "Survival-Recon", what: "true survival / disaster story as a linear film: photoreal AI reconstructions of PLACES, vehicles, weather and anonymous silhouettes + archive photos + maps",
    wpm: 145, words: [2100, 3000], scenes: [14, 22], minutes: [15, 20], shot: [4, 6], realMin: 25, renders: [30, 55],
    style: "cinematic survival documentary still, photorealistic, dramatic natural light, film grain, highly detailed, no text, no watermark, no identifiable faces",
    people: "Never an AI image of a real or named person: survivors, victims, crew and rescuers appear ONLY in real archive photos or as anonymous silhouettes / from behind / at a distance (\"no faces\"). No re-enactment of a real victim's death. Respect for the dead and the families.",
    shape: "cold open in the worst moment (no greeting) → who they were and why they were there → the chain of decisions and events in order (the channel's spine: day counter / altitude / decisions …) → the lowest point → rescue or the end → what investigators found and what changed → a quiet last line." },
  E3: { ...BASE, id: "E3", name: "Cartoon", what: "flat cartoon explainer: AI flat-illustration stills in the channel's own palette + the channel's signature graphic carrying every reason / number",
    wpm: 155, words: [1200, 1900], scenes: [10, 16], minutes: [8, 12], shot: [4, 6], realMin: 10, renders: [35, 65],
    style: "flat vector cartoon illustration, clean bold outlines, simple shapes, limited palette, soft shadows, explainer-video style, no text, no letters, no watermark, no real people, no logos",
    people: "Never draw a real or named person (no caricatures of real people, no logos or brand mascots): generic cartoon characters only.",
    shape: "hook (a price / a number / a surprising everyday fact + the question) → each reason as one step of the channel's signature (price tag cut / bazaar haggle / auction bid / slice …) with a concrete number → the twist → what it means for the viewer → one-line wrap-up." },
  E4: { ...BASE, id: "E4", name: "Cinematic", what: "full-screen cinematic machine / megaproject film: photoreal AI renders + real footage stills, a cut every 3–4 s, almost no on-screen text, immersive second-person narration",
    wpm: 150, words: [1500, 2400], scenes: [12, 20], minutes: [10, 16], shot: [3, 4], realMin: 25, renders: [40, 70],
    style: "epic cinematic photograph, photorealistic, golden hour or dramatic industrial light, ultra wide, 35mm, highly detailed, no text, no watermark, no identifiable people",
    graphics: ["num", "counter", "meter", "stamp", "g:num", "g:counter", "g:meter", "g:bars", "g:ladder", "g:checklist", "g:title", "g:end"],
    shape: "cold open inside the machine/site in second person (\"You are standing…\") → scale (one number the eye can feel) → how it works step by step → the hardest problem and how it was solved → the record / the test → what comes next → a short powerful last line." },
  E5: { ...BASE, id: "E5", name: "Drama", what: "AI family-drama episode told by ONE narrator voice (the channel's narrator device): AI stills of FICTIONAL characters with fixed looks, no lip-sync",
    wpm: 140, words: [1500, 2200], scenes: [10, 16], minutes: [10, 14], shot: [4, 6], realMin: 0, renders: [40, 70], research: "none",
    style: "cinematic drama film still, photorealistic, emotional lighting, shallow depth of field, highly detailed, no text, no watermark",
    people: "Only FICTIONAL characters (never a real or famous person, never a celebrity look-alike). Give every character a fixed look line (age, face, hair, clothes) and repeat it in every prompt with that character so they stay recognisable.",
    graphics: ["note", "stamp", "g:title", "g:quote", "g:end"],
    shape: "the episode's hook scene → the family and the secret → three escalating turns → the confrontation → a cliffhanger last line (the channel's ending device). Original story: no plot copied from a real TV show." },
  E6: { ...BASE, id: "E6", name: "Media-Commentary", what: "commentary on official media: official stills / featurette clips (≤ 8 s, added by hand) + own diagrams carrying the analysis; never a recap",
    wpm: 155, words: [1500, 2100], scenes: [10, 16], minutes: [10, 14], shot: [3, 5], realMin: 25, renders: [10, 25],
    style: "cinematic behind-the-scenes illustration, film set, cameras and lights, photorealistic, no text, no watermark, no identifiable people, no actors",
    people: "Never an AI image of an actor, director or any real person; never recreate a copyrighted character or shot. Real people only in free-licence photos.",
    shape: "the famous moment (described, not shown at length) + the question \"how did they do it?\" → the plan → the set / the rig / the trick step by step → what went wrong → the result on screen → what it changed in film-making." },
  E7: { ...BASE, id: "E7", name: "Sleep", what: "calm long-form for sleep: very slow pans over paintings / public-domain art / NASA images / soft AI scenes, long shots, no on-screen text after the title, whisper-soft narration",
    wpm: 115, words: [7000, 16000], scenes: [24, 60], minutes: [60, 180], shot: [18, 40], realMin: 30, renders: [30, 70],
    style: "soft painterly scene, calm, warm candlelight or moonlight, muted colours, gentle atmosphere, no text, no watermark, no identifiable people",
    graphics: ["g:title", "g:end"],
    shape: "a gentle welcome line (no hook, no cliff-hangers) → slow walk through the subject in calm descriptive passages → many small sensory details → no violence, no gore, no alarming facts → the voice fades into calm. Never \"subscribe\" in the middle." },
  E8: { ...BASE, id: "E8", name: "Fast-News", what: "24–72 h trend explainer: the news + why it matters, real photos/maps + the channel's signature scoreboard/meter; numbers on screen",
    wpm: 160, words: [950, 1700], scenes: [8, 14], minutes: [6, 10], shot: [4, 6], realMin: 30, renders: [10, 25], research: "news",
    style: "editorial news illustration photo, photorealistic, clean modern light, highly detailed, no text, no watermark, no identifiable people",
    shape: "headline in one sentence + the number that matters (no greeting) → what happened (who, what, when; only facts from the sources, dated) → why it happened → what it means (for the channel's audience) → what to watch next → one-line sign-off. Never speculate as fact; say \"reported by\" + the outlet." },
};
export function engineOf(name) {
  const k = String(name || "E1").slice(0, 2).toUpperCase();
  const e = ENGINES[k];
  if (!e) throw new Error(`unknown engine ${name}`);
  return e;
}
