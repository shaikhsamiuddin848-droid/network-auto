# Bell to Bell: channel rules

**LENGTH (user, 2026-12-31, stronger than every other length in this file): each video is UNDER 12 minutes; aim for 9–11 minutes.** One strong story, no filler; a fresh question or reveal every 1–2 minutes.

- **What it is:** faceless modern-boxing documentaries, modelled on the format of Fight Story (@FightStoryByAlex), with our own name, look, voice and music. Working name "Bell to Bell" (set 2026-11-23); the user can rename before the first upload.
- **Separate channel:** never mention, link or reuse anything from the user's other channels.
- **Audience:** United States first, then UK. American English; weights in pounds, heights in feet/inches.
- **Length:** 18–25 minutes (~2,800–3,500 spoken words). Every long video also gets 3 vertical Shorts (≤ 60 s).

## Formats (ranked by what works on the reference channel)
1. **"When Cocky Fighters Get Humbled By [one fighter]"**: one hero, 5–8 opponents who talked trash; each fight = trash-talk setup → fight → finish → reaction. Always ONE named fighter in the title, never generic "Part N" compilations (those flopped).
2. **Career doc with a nickname hook**: "The Mexican Monster: …", "The Most Terrifying Finisher of This Generation".
3. **Dream matchup "X vs Y"**: both careers side by side, tale of the tape, styles, prediction question at the end.
4. **Next superstar** prospect videos and **rise and fall / redemption** stories.
- Pick fighters with big current search interest (Inoue, Canelo, Tank Davis, Crawford, Pacquiao, Benavidez, Usyk, Pitbull Cruz, Bam Rodriguez…) or a fight that's about to happen. Avoid quick fight-night recaps and old-era stories without a modern hook.

## Structure (long video)
1. **Cold open (30–60 s):** opponents' trash-talk soundbites cut fast against the hero's calm, one big knockout moment, a 3–4 line narrator hook ("He doesn't sell fights with his mouth. He ends them with his fists.").
2. "Welcome back to Bell to Bell." + one line on what this video covers.
3. **ROUND cards** as chapters (ROUND 1, ROUND 2 …): one opponent or one career stage per round.
4. Each round: who the opponent was and what he said → the fight with the key moments → the finish → the aftermath.
5. **Ending:** what's next for the fighter, a direct question for the comments ("Who wins? Let us know"), subscribe line.

## Narration
- Short, punchy, confident sentences; build tension before each finish. No filler, no "in this video we will".
- Facts (records, dates, rounds, times, weights, quotes) only from BoxRec, official broadcasters or named outlets; every number checked. Quotes are the fighters' real words from the clips we show.

## Visuals and editing
- A cut every 3–5 s. Real fight broadcast excerpts are the main visual; between them press-conference / face-off / interview soundbites and our own graphics.
- Keep the real **commentator call and crowd** for the big moments (1–3 s bites, e.g. "HUGE RIGHT HAND!") and real **trash-talk soundbites** (≤ 8 s); otherwise duck or mute broadcast audio under the narration.
- Own graphics in every round: fighter plate with record, tale of the tape, round clock tag, punch-stat or KO counter, timeline. Aim for at least a quarter of the runtime with our graphics on screen so it is not "reused content".
- Almost no other on-screen text (like the reference): names, records and a few stats only.

## Footage (copyright)
- Source: official broadcaster/promoter uploads (DAZN, Top Rank, Matchroom, PBC, Golden Boy, Queensberry, Riyadh Season) and press conferences. The user approved Claude downloading them (2026-11-23). Never other creators' edits or re-uploads.
- Every excerpt **≤ 8 s** (`npm run clip -- trim`), narrated over / commented on. Strip-check every clip's head and tail (input -ss cuts can be 1–3 s off).
- Log every excerpt (source video, URL, start, length) in `footage/credits.json`; fair use is the user's risk. Content ID claims are possible; keep excerpts short and transformed.

## People
- All fighters are real people: **never AI-generate a fighter or any real person**, never fake events. Thumbnails may combine two real photos/frames in a clearly-a-graphic face-off for matchup videos, never a staged fake meeting (no "Pacquiao vs McGregor" photoshops).
- No mocking of injuries, no medical claims, no gore close-ups in thumbnails (ads).

## Thumbnails and titles
- Thumbnail: one or two fighters, big faces, intense expressions; name bar at the bottom (white plate, second word in gold or red, see bb.js `BB.namebar`); one small hand-written note with an arrow ("30 WINS 28 KOS"). Our own design, no broadcaster logos.
- Titles: emotional words + the fighter's name/nickname: Humbled, Cocky, Brutal, Monster, Most Avoided, Terrifying, Karma. No false claims.
- Description: summary, chapters, credits from `footage/credits.json`, music credit, the footage disclaimer from profile.json.

## Production
- Kit: `graphics/assets/bell-to-bell/bb.js` + shot engine `graphics/assets/explainer/kit.js`; generator `projects/bell-to-bell/<video>/scenes.mjs` (structure of the Real Vice generator, RV → BB, fonts Big Shoulders Display / Barlow / Barlow Condensed, `BB.css(id)` for grain + vignette).
- Look: see channels/STYLES.md (championship arena: navy, canvas blue, belt gold, rope red).
