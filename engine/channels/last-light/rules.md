# Last Light: channel rules

**LENGTH (user, 2026-12-31, stronger than every other length in this file): each video is UNDER 12 minutes; aim for 9–11 minutes.** One strong story, no filler; a fresh question or reveal every 1–2 minutes.

Reference: **Atlas One** (@AtlasOne-h2b), studied 2026-11-18 (Tromelin 3.1M views, Selkirk 725k, Leon Crane). We copy the *format*, never its scripts, titles, thumbnails or story choices (see `topics.md` → "already done by Atlas One").

## Look (what makes it a Last Light video)
- **Full-screen cinematic pictures only**, 1920×1080: photoreal AI reconstructions (the survivors, the ship, the camp, the weather) + real archive photos + maps + stock footage. Never a pure slideshow: at least ~15% real photos/footage/maps per video.
- **Grade:** cold and cinematic — steel-blue/teal shadows, slightly desaturated, warm ember only where there is fire, lamps or a low sun. Soft vignette + fine film grain on every shot. Darker than Atlas One; never Mega Machines' warm gold.
- **Pace:** a new shot every 4–6 s (≈200–250 shots in 18 min). Every still moves (slow push or pan). Hard cuts; a 1 s dip-to-black between chapters.
- **Text (user asked for more engagement, 2026-11-19):** small Cormorant italic date/place tag at time jumps, plus:
  - **Chapter card** on each chapter's first shot: "CHAPTER IX" (Cormorant, ember, spaced) + Anton title + place/date, over a dark band; fade up from black (never a hard black blip between scenes).
  - **Film title card** ("ENDURANCE" + one line) at the end of the cold open.
  - **Big numbers** on the key facts only (6–10 per video): Anton ember number counting up + white unit + italic subline, lower-left shade.
  - **Animated route** on a real period chart (ember glowing line drawing itself, dot + dark label) 3–4 times per video.
  - A 0.4 s dissolve on every third cut; hard cuts elsewhere.
- **Picture/voice sync:** a picture never appears before the voice mentions what it shows (the generator holds back stills whose name words come later, and never borrows the next chapter's stills).
- **Sound design:** synthesized with FFmpeg (no licence needed): wind/sea ambience under the chapter, low boom on chapter cards, hit on numbers, whoosh on maps (`projects/last-light/<video>/sfx.mjs`).
- Real archive photos get a thin ice-white 2 px frame + soft shadow over a blurred copy of themselves (so viewers can tell real from reconstruction).
- Thumbnail: one dramatic AI scene, survivor close-up, huge **Anton** number in ember orange + one small ice-white word. Bottom-right corner free.

## AI depictions of real people (user decision, 2026-11-18)
- Allowed on this channel, **Atlas One style**: AI reconstructions of the real people in the story, including faces.
- Always disclosed: the description's first lines say scenes are AI reconstructions, and the YouTube **"altered or synthetic content"** box is ticked at upload.
- AI images show only what the sources say happened — never invented crimes, gore, nudity or humiliation. No graphic injuries (cut away to hands, faces from behind, the weather).
- Prefer real archive photos of the real people whenever free-licence ones exist; use AI for what no camera saw.
- For living survivors, keep AI faces generic/out of focus or from behind (likeness of a living person is a legal risk); still OK to show them in their real archive photos.

## Narration
- Third-person story, present-tense moments for tension ("The ice moves. The ship groans."), past tense for context. Slow, calm, deep US male (`en-US-RogerNeural`, -6%).
- Structure: cold open at the worst moment (30–45 s) → who they were and why they went → the disaster → the long middle (food, cold, sickness, morale, small victories) → the gamble → rescue → what happened after / what we learned → quiet close + subscribe.
- **Length:** 15 min minimum, target 16–20 → **2,600+ spoken words**. Numbers spoken ("four hundred and ninety-seven days").
- Truth: dated facts from the survivors' own books/diaries and museum sources; disputed details as "according to…", "legend says…" (e.g. the "Men wanted" advert). Sources list at the bottom of `script.md`.

## Titles
- Number + ordeal + twist/question, own wording each time: "497 Days Trapped in Antarctic Ice: How Did All 28 Men Survive?"

## Music & credits
- Licensed music only (Kevin MacLeod CC BY with the credit line, or YouTube Audio Library), never another channel's track. Every photo/clip credit in `footage/credits.json` → description.
