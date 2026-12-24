# Network Auto: the two Claude gates (every NEW channel)

Free AI writes nothing that is published. Two steps per video are Claude's job and are never skipped. Before a gate, read
`channels/<channel>/rules.md` (format, language, length, what is banned) and the ENGINE rules in `engines.mjs`.
Slugs are `<channel>--<topic>` (e.g. `black-box--tenerife-1977`); project files live in `projects/<channel>/<slug>/`.

## Which videos wait?
Network HQ shows them (column "Claude") — or on the PC:
```
node projects/network-auto/cloud.mjs pull <slug>          # project files from release na-<slug>
node projects/network-auto/studio.mjs status <slug>
```

## Lock (one Claude per gate)
Before a gate write `projects/network-hq/gate-locks/<channel>-<slug>.lock` (current time); skip a video whose lock is younger
than 3 hours (another session is on it). Delete the lock when the gate is pushed. The hourly task `claude-gates-24x7` uses the same locks.

## Gate 1: script + fact check (stage `factcheck` = waiting)
```
node projects/network-auto/packet.mjs build <slug> factcheck      # → projects/<channel>/<slug>/work/packet-factcheck.txt
```
1. Read the packet: channel rules, engine shape, the free-AI draft (if any) and the RAW sources. Write the answer in the packet's
   format, IN THE CHANNEL'S LANGUAGE (Urdu in Urdu script, Hindi in Devanagari, Arabic in Arabic script ...; never Roman Urdu),
   words + scenes inside the channel range, 4–8 chapters, per-scene Commons search phrases (English), AI still prompts (English,
   never a real or named person; E5 drama: fictional characters with fixed look lines), sources with URLs, FACTCHECK notes.
2. Save as `projects/<channel>/<slug>/work/answer-factcheck.txt`, then
   `node projects/network-auto/packet.mjs apply <slug> factcheck <file>` (fix what the check reports, apply again).
3. Push it back so the cloud continues: `node projects/network-auto/cloud.mjs push <slug>`.
   The user then approves the script in Network HQ (that starts the paid ai33 voice).

## Gate 2: scene plan (stage `plan` = waiting, after voice + photos + AI stills)
```
node projects/network-auto/packet.mjs build <slug> plan            # + contact sheets work/photos/contact-N.jpg
```
1. Look at EVERY contact sheet (cNNN real, aNN AI). Mark wrong-place / junk photos.
2. Answer with the JSON plan: a picture per sentence group at the engine pace, real share ≥ the engine minimum, the channel's
   signature graphics (profile.format.signature), true notes, music sections from the channel's own 4 tracks, 3 thumbnails.
3. `node projects/network-auto/packet.mjs apply <slug> plan <file>` then `node projects/network-auto/cloud.mjs push <slug>`.
4. Look at the draft frame sheet before the user is told the draft is ready.
   Faults found in the first drafts (2026-12-23), check for them in the plan already:
   - `g:bars`: the text of the LONGEST bar runs off the right edge above ~8 characters ("MOST LIKELY" was cut): keep it short ("LIKELY", "$27B").
   - `stamp`: at most ~11 characters, on a calm dark picture.
   - AI stills: look at the picture, not its name (a "pancreas" was a liver, a "smoking ship" a car, banknotes had garbled text and a made-up face).
   - No diagrams with labels in another language.
5. Urdu channels: the voice transcript comes back in Hindi letters and would become the YouTube captions. Before pushing the plan run
   `node projects/network-auto/fix-captions.mjs <slug>` (keeps the times, puts the real Urdu script back).
6. Before writing the plan run `node projects/network-auto/repair-voice.mjs check <slug>` and compare years and decimals with `vo/sNN.txt`: ai33 sometimes drops
   or changes text (Urdu and Arabic, found 2026-12-23). Repair with `repair-voice.mjs apply` first, because the cue times change.

## After the user approves the draft
Cloud: final render (one job per scene) → mix (-14 LUFS) → description + credits + 3 thumbnails into release na-<slug>.
Look at the thumbnails and description once; then the user uploads (HQ → "uploaded" with the YouTube link).
