// node projects/network-auto/clips.test.mjs   (no internet)
import assert from "node:assert/strict";
import { calm, pixabayHit, pexelsHit, shares, look } from "./stages/clips-core.mjs";
import { useClips } from "./stages/clips-core.mjs";
assert.deepEqual(calm([2, 9], 14), [2, 9]); assert.deepEqual(calm([], 8), [0, 8]);
const hit = { id: 1, type: "film", isAiGenerated: false, duration: 11, user: "u", tags: "pamukkale, turkey", pageURL: "p", videos: { large: { url: "x", width: 1920, height: 1080 } } };
assert.equal(pixabayHit(hit).stock, true);
for (const bad of [{ isAiGenerated: true }, { isAiGenerated: undefined }, { type: "animation" }, { duration: 3 }, { videos: { a: { url: "x", width: 1080, height: 1920 } } }]) assert.equal(pixabayHit({ ...hit, ...bad }), null); // AI-made, cartoon, short, upright
assert.equal(pexelsHit({ id: 1, duration: 9, url: "https://www.pexels.com/video/ai-generated-river-12/", video_files: [{ link: "x", file_type: "video/mp4", width: 1920, height: 1080 }] }), null);
assert.ok(shares("Frontinus Gate Hierapolis", "Aerial View of Ancient Gate in Hierapolis, Frontinus Gate", 2)); assert.ok(!shares("Frontinus Gate Hierapolis", "gate of a farm", 2)); assert.ok(!shares("aerial view", "anything"));
assert.equal(look({ title: "Dubai skyline at sunset Video" }), look({ title: "Dubai sunset skyline video" })); assert.notEqual(look({ title: "Dubai skyline at sunset" }), look({ title: "New Year fireworks over Dubai" }));
// an unused clip goes into its own scene, on a plain picture that is short enough; stock and junk are never put in by itself
const plan = { "01": { sceneSeconds: 30 } }, scenes = () => ({ "01": [{ t: 0, s: "c001", note: "X" }, { t: 5, s: "c002" }, { t: 20, s: "c003" }, { t: 26, s: "g:end" }] }), v = { id: "v01", clip: "v.mp4", dur: 9, scene: 1, kind: "real" };
let s = scenes(); assert.equal(useClips(s, plan, [v]), 1); assert.equal(s["01"][2].s, "v01"); assert.equal(s["01"][1].s, "c002");
for (const bad of [{ stock: true }, { kind: "junk" }, { dur: 5 }, { scene: 7 }]) { s = scenes(); assert.equal(useClips(s, plan, [{ ...v, ...bad }]), 0); }
s = { "01": [{ t: 0, s: "g:globe" }, { t: 5, s: "ph:c002" }, { t: 11, s: "ph:c003", note: "X" }] }; assert.equal(useClips(s, plan, [{ ...v, kind: "place" }], "ph:"), 1); assert.equal(s["01"][1].s, "ph:v01"); // Strange Earth writes ph:
assert.equal(useClips({ "01": [{ t: 0, s: "ph:c001" }, { t: 5, s: "ph:c002" }] }, plan, [{ ...v, kind: "context" }], "ph:"), 0);
console.log("clips: all tests ok");
