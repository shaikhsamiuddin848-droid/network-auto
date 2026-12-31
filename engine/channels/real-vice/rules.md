# Real Vice: channel rules

**LENGTH (user, 2026-12-31, stronger than every other length in this file): each video is UNDER 12 minutes; aim for 9–11 minutes.** One strong story, no filler; a fresh question or reveal every 1–2 minutes.

- **What it is:** a channel only about GTA 6, covering everything: characters and story, gameplay and systems, the map, vehicles, weapons, money, missions, secrets, news, comparisons with older GTAs, and the real Florida behind Leonida.
- **Separate channel:** own name, look, voice, music and folders. Never mention, link or reuse anything from the user's other channels.
- **No console (for now):** the user has no PS5/Xbox. Visuals = Rockstar official media used with commentary, plus our own graphics (maps, diagrams, stat cards, timelines) and stock/archive footage. If the user gets a console, own captured gameplay becomes the main visual and guides/walkthroughs open up.
- **Audience:** United States first. American English, miles first, dollars.
- **Length:** long videos at least 12 minutes (~2,000 spoken words). Every long video also gets 3 vertical Shorts (≤ 60 s). News can be quick Shorts on their own.
- **Structure (long):** hook with the most surprising fact (20–40 s) → title → context → main sections with a clear on-screen chapter tag → "what this means when you play" → closing question for comments + subscribe.

## Rockstar material (copyright + monetisation)
- Allowed: official trailers, gameplay trailers, Newswire screenshots and artwork, downloaded by the user from Rockstar's official channels/site. Never leaks, ripped game files, datamined assets, or other YouTubers' gameplay (unless they give written permission and are credited).
- Every piece is **transformed**: our narration explains or analyses it, with our own zooms, circles, labels, split-screens and maps on top. Never a trailer or clip played as-is for long.
- Video clips **max 8 s each** (`npm run clip -- trim`); screenshots/artwork can stay longer with a slow move and our graphics on top. Aim for at least a third of every video to be our own graphics, maps or stock, so it is not "reused content".
- Never Rockstar music, radio tracks or trailer audio under our voice (mute the clip, or keep a 1–2 s sound bite at most).
- Log every Rockstar file (which trailer/screenshot, URL, timecode) in `footage/credits.json`; fair use is the user's risk.

## Characters & people
- Characters (Jason, Lucia, everyone) are shown only from official Rockstar media. **Never AI-generate a GTA character** or anything in Rockstar's designs, and never real people (the actors included).
- Actors and Rockstar staff are named only from official credits or named outlets; no rumours about their private lives.
- Real Florida events and viral people: from public reporting with attribution, no mocking, no doxxing.

## Facts, titles, thumbnails
- GTA 6 details come from Rockstar or named outlets, or (after launch) from what the game itself shows. Leaks and rumours are labelled as such. Story spoilers are flagged in the title/thumbnail and at the start.
- Thumbnails: our own neon design. Official screenshots may be used as a base, but no Rockstar logo or copied key-art layout, and no gore (ads). Say "GTA 6" in titles, never "Official".
- **Description:** sources, every credit from `footage/credits.json`, music credit, and "Real Vice is a fan channel, not affiliated with Rockstar Games or Take-Two Interactive."
- **Look:** see channels/STYLES.md (neon Miami night: deep purple, hot pink, teal, sunset orange; Bungee titles, VT323 data, light VHS grain).

## Production (set up 2026-11-18)
- Kit: `graphics/assets/real-vice/rv.js` (+ shot engine `graphics/assets/explainer/kit.js`). Per-video generator `projects/real-vice/<video>/scenes.mjs` reports the own-graphics + stock share (keep ≥ 33%).
- Rockstar media: the official press page https://www.rockstargames.com/VI/media has direct "download and share" zips (screenshots, artwork, clips) and full-quality trailers; excerpts are cut into `graphics/assets/<video>/clips/` with `footage/clips.txt` (name, trailer, start, length) and logged in `footage/rockstar-log.json`.
- Avoid ad-unfriendly official shots (strip club, bikini/nudity close-ups) even though Rockstar published them.
- Music bed per chapter: `projects/real-vice/<video>/audio-bed.mjs`; mix with `node scripts/mix-explainer.mjs real-vice/<video> projects/real-vice/<video>/work/delivery --music projects/real-vice/<video>/work/music-bed.wav --out output/real-vice/<video>.mp4`.
- Thumbnails: `graphics/compositions/real-vice-brand/thumb.html` via the video's `thumbs.mjs` (headless Chrome). Brand files in `channels/real-vice/brand/`.
