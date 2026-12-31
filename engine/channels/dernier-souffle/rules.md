# Dernier Souffle: channel rules

**LENGTH (user, 2026-12-31, stronger than every other length in this file): each video is UNDER 12 minutes; aim for 9–11 minutes.** One strong story, no filler; a fresh question or reveal every 1–2 minutes.

French sister channel of Last Light. Same production engine, its own look, language and story list. Full strategy in `plan.md`.

## Look
- Full-screen 1920×1080 pictures only: photoreal AI reconstructions + real archive photos + maps + stock. At least ~15% real photos/footage/maps per video.
- **Grade:** storm grey-green, desaturated, deep shadows. The only warm colour is **flare red** (#e63a2e): flares, fire, life jackets, warning lights. Never Last Light's teal/ember grade, never its Anton/Cormorant fonts.
- **Pace:** a new shot every 4–6 s; every still moves; hard cuts, 1 s dip-to-black between chapters.
- **Text (French only):** EB Garamond italic date/place tag lower-left; chapter card "CHAPITRE III" + Archivo Black title; 6–10 big flare-red numbers per video; 3–4 animated routes on real period maps.
- Real archive photos get a thin bone-white frame over a blurred copy of themselves, so viewers can tell real from reconstruction.

## AI depictions of real people (user decision, 2026-12-07)
- **Allowed**, same as Last Light: AI reconstructions of the real people in the story, including faces.
- Always disclosed (French disclaimer in the first lines of the description + YouTube "altered or synthetic content" box); only what the sources say happened; no gore, no graphic injuries; living survivors only from behind/out of focus.

## Narration (French)
- Third person; present tense for tension ("La glace craque. Le navire gémit."), passé composé/imparfait for context. Calm, deep male documentary voice.
- Structure: cold open at the worst moment (30–45 s) → who they were → the disaster → the long middle → the gamble → rescue → what happened after → quiet close + "abonnez-vous".
- **Length:** 15 min minimum, target 16–20 → **2,500+ spoken words**. Numbers written as words in the voice script ("cent quarante-sept").
- Metric units only. French typography (non-breaking space before : ; ! ?). Use "vous" when addressing the viewer.
- Truth: survivors' own books/diaries, museum and archive sources (Gallica/BnF, INA references). Disputed details as "selon…", "la légende raconte…". Sources at the bottom of `script.md`.
- Before every pick, check François Calvier's full HDS list (`topics.md`) and choose a clearly different story or angle.

## Titles & thumbnails
- Titles in French, number + ordeal + twist, own wording: "Il a marché 5 jours dans les Andes enneigées : ce qu'aucune bête n'aurait fait".
- Thumbnail: one dramatic AI scene + huge Archivo Black number in flare red + one bone-white word. Bottom-right free.

## Language check
- The user doesn't speak French and chose **AI checks only, no native speaker** (2026-12-07). So every video gets two checks:
  1. **Script:** a second AI pass (OmniRoute; if it's down, Claude does it directly) for grammar, gender/agreement, typography and natural phrasing, before any voice is made.
  2. **Voice:** transcribe the final French voiceover (`npm run llm -- transcribe`) and compare it with the script, to catch mispronounced names, numbers and dates; fix with respelling and regenerate only the broken lines.
- Names and places keep their real French spelling in the on-screen text even if the voice script uses a phonetic respelling.

## Music & credits
- Own licensed set in `music/dernier-souffle/` (never Last Light's tracks). Every photo/clip credit in `footage/credits.json` → description.
