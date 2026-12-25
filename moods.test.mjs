// node projects/network-auto/moods.test.mjs   (no internet)
import assert from "node:assert/strict";
import { moodShots, soundPlan, SOUNDS, beatsOf } from "./stages/moods-core.mjs";
const beats = [{ t: 0, s: "c1" }, { t: 5, s: "c2", mood: "suspense" }, { t: 10, s: "c3", mood: "suspense" }, { t: 15, s: "c4", mood: "reveal" }, { t: 20, s: "v01", mood: "excite" }, { t: 25, s: "g:num", mood: "danger", num: { to: 5 } }];
const shots = beats.map((b) => ({ d: 5, tr: "cut", items: [], cam: [], ...(b.s[0] === "v" ? { video: {} } : b.s[0] === "g" ? {} : { img: "x", imgFilter: "none" }) }));
assert.equal(moodShots(shots, beats), 4);
assert.equal(shots[0].imgFilter, "none"); assert.equal(shots[1].tr, "dip"); assert.equal(shots[2].tr, "cut"); assert.equal(shots[3].tr, "flash"); assert.equal(shots[4].tr, "cut"); assert.equal(shots[5].items.length, 0);
const p = soundPlan({ "01": { sceneSeconds: 30 } }, { scenes: { "01": beats } });
const has = (s, t) => p.cues.some((c) => c[1] === s && Math.abs(c[0] - t) < 0.01);
assert.ok(has("drone", 5)); assert.ok(has("riser", 12)); assert.ok(has("boom", 15)); assert.ok(has("bell", 15.08)); assert.ok(has("whoosh", 24.8)); assert.ok(p.music.some((m) => m[2] === -26)); assert.equal(p.total, 30);
assert.ok(!soundPlan({ "01": { sceneSeconds: 30 } }, { scenes: { "01": beats } }, {}, { cartoon: true }).cues.some((c) => c[1] === "boom"));
for (const [k, f] of Object.entries(SOUNDS)) { const a = f(); let m = 0; for (const x of a) { assert.ok(Number.isFinite(x), k); m = Math.max(m, Math.abs(x)); } assert.ok(m > 0.1 && m < 2.5, `${k} peak ${m}`); assert.ok(Math.abs(a.at(-1)) < 0.05, k + " ends softly"); }
assert.ok(beatsOf(6).every((t) => t < 5.2));
console.log("moods: all tests ok");
