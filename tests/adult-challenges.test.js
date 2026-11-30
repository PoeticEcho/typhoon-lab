import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { challengeCount, researchUnlocked, surveyDifference } from "../src/world/challenges.js";

const buildEngine = build({
  entryPoints: ["src/world/engine.js"], bundle: true, write: false,
  format: "esm", platform: "node",
}).then(bundle => import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64")));

function placeTools(engine, world, tools, lon, lat) {
  for (const tool of tools) assert.ok(engine.place(world, { kind: "place", tool, lon, lat }).ok);
}

test("two seeds support strong-storm, endurance and merger rewards, deterministically", async () => {
  const engine = await buildEngine;
  const world = engine.openWorld(undefined, true);
  for (const lon of [140, 140.7]) {
    placeTools(engine, world, ["formation", "warm", "warm", "warm", "moisture", "low-shear"], lon, 16);
  }
  for (let t = 0; t < 40; t++) {
    if (t % 10 === 0) for (const storm of world.state.storms.filter(s => s.wind < 55)) {
      placeTools(engine, world, ["warm", "warm", "warm", "moisture", "low-shear"], storm.lon, storm.lat);
    }
    engine.stepWorld(world, 4);
  }
  const earned = world.challenge.earned;
  assert.ok(earned.power);
  assert.ok(earned.endure);
  assert.ok(earned.merge);
  assert.equal(earned.natural, undefined);
  const restored = await engine.restoreWorld(world.log, undefined, undefined, true);
  assert.deepEqual(restored.challenge.earned, earned);
  assert.ok(engine.worldFrame(world).grid.rain instanceof Float32Array);
  assert.equal(engine.openWorld().challenge, null);
});

test("natural birth alone earns no star, but a weakening intervention followed by dissipation does", async () => {
  const engine = await buildEngine;
  const world = engine.openWorld(undefined, true);
  engine.place(world, { kind: "genesis", on: true });
  engine.stepWorld(world, 18 * 4);
  const natural = world.state.storms.find(s => s.sourceLowId < 0 && s.wind >= 17);
  assert.ok(natural);
  assert.equal(world.challenge.earned.natural, undefined);
  for (let t = 0; t < 24 && !world.challenge.earned.natural; t++) {
    const storm = world.state.storms.find(s => s.id === natural.id);
    if (t % 6 === 0 && storm) placeTools(engine, world,
      ["cool", "cool", "cool", "dry", "dry", "high-shear", "downdraft"], storm.lon, storm.lat);
    engine.stepWorld(world, 4);
  }
  assert.equal(world.state.stormArchive.find(s => s.id === natural.id)?.endReason, "dissipated");
  assert.ok(world.challenge.earned.natural);
});

test("survey compares different sea points observed at the same model tick", () => {
  const first = { lon: 140, lat: 16, tick: 12, temp: 30, land: false };
  const second = { lon: 150, lat: 38, tick: 12, temp: 23, land: false };
  assert.equal(surveyDifference(first, second), 7);
  assert.equal(surveyDifference(first, { ...second, tick: 16 }), null);
  assert.equal(surveyDifference(first, { ...second, land: true }), null);
  assert.equal(surveyDifference(first, first), null);
});

test("any three distinct challenge stars unlock research, with two still locked", () => {
  const earned = { natural: "소멸", survey: "5°C", extra: true };
  assert.equal(challengeCount(earned), 2);
  assert.equal(researchUnlocked(earned), false);
  assert.equal(researchUnlocked({ ...earned, merge: "합체" }), true);
  assert.equal(researchUnlocked(undefined), false);
});

test("a three-layer placement is one replayable, all-or-nothing command", async () => {
  const engine = await buildEngine;
  const world = engine.openWorld(undefined, true);
  const brush = { kind: "brush", tool: "warm", lon: 140, lat: 16, amount: 3 };
  assert.ok(engine.place(world, brush).ok);
  assert.equal(world.state.effects.length, 3);
  assert.equal(world.log.commands.length, 1);
  const restored = await engine.restoreWorld(world.log, undefined, undefined, true);
  assert.deepEqual(restored.state.effects, world.state.effects);
  assert.ok(!engine.place(world, { ...brush, amount: 4 }).ok);
  assert.ok(!engine.place(world, { ...brush, tool: "unknown" }).ok);
  assert.equal(world.state.effects.length, 3);
});
