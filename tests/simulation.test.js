import test from "node:test";
import assert from "node:assert/strict";
import { missions } from "../src/content/missions.js";
import { tutorialScenes } from "../src/content/tutorial.js";
import { defaults, isLand } from "../src/core/ocean.js";
import { evidence } from "../src/core/findings.js";
import {
  addChange,
  environmentAt,
  forkChange,
  modelTime,
  observable,
  simulate,
  stageLabel,
  versionedRun,
  windText,
} from "../src/core/simulation.js";
import { storyFrame, storyRun } from "../src/core/story.js";

const favorable = {
  ...defaults,
  temp: 29,
  humidity: 80,
  shear: 3,
  seeded: true,
};

test("model clock keeps two digits at the hour and each quarter hour", () => {
  assert.deepEqual(
    [0, 0.25, 0.5, 0.75, 1, 24.25].map(modelTime),
    ["00시 00분", "00시 15분", "00시 30분", "00시 45분", "01시 00분", "24시 15분"],
  );
});

test("a seed needs sustained favorable conditions; the threshold is measured on the model wind", () => {
  const run = versionedRun(favorable);
  assert.equal(simulate(run, 7.75).born, null);
  assert.equal(simulate(run, 8).stage, "depression");
  assert.equal(simulate(run, 14.25).reached, null);
  const firstStorm = simulate(run, 14.5);
  assert.equal(firstStorm.reached, 14.5);
  assert.equal(firstStorm.stage, "typhoon");
  assert.ok(firstStorm.wind >= 17);
  assert.equal(windText(16.98), "17 미만");
  assert.equal(windText(17), "17.0");
  for (const changed of [
    { seeded: false },
    { lat: 0 },
    { temp: 24 },
    { humidity: 45 },
    { shear: 20 },
    { land: true },
  ]) {
    assert.equal(
      simulate(versionedRun({ ...favorable, ...changed }), 96).reached,
      null,
      JSON.stringify(changed),
    );
  }
});

test("children can succeed at different sea locations, with different settings and orders of intervention", () => {
  for (const [lon, lat] of [
    [140, 16],
    [150, 14],
  ]) {
    assert.equal(isLand(lon, lat), false);
    const start = versionedRun({
      ...defaults,
      lon,
      lat,
      temp: 24,
      humidity: 55,
      shear: 17,
    });
    const weather = { temp: 28, humidity: 75, shear: 5 };
    const seedFirst = addChange(
      addChange(start, 0, { seeded: true }),
      5,
      weather,
    );
    const weatherFirst = addChange(addChange(start, 0, weather), 5, {
      seeded: true,
    });
    for (const choice of [seedFirst, weatherFirst]) {
      const frame = simulate(choice, 72);
      assert.ok(frame.reached > 5 && frame.wind >= 17);
      assert.deepEqual(simulate(JSON.parse(JSON.stringify(choice)), 72), frame);
    }
    assert.deepEqual(start.actions, []);
  }
});

test("a fork changes one input, retains all earlier activity and preserves other later interventions", () => {
  const original = addChange(
    addChange(versionedRun(favorable), 3, { humidity: 75 }),
    20,
    { temp: 30, humidity: 85 },
  );
  const changed = forkChange(original, 16, { temp: 24 });
  assert.deepEqual(simulate(original, 15.75), simulate(changed, 15.75));
  const finalA = environmentAt(original, 42),
    finalB = environmentAt(changed, 42);
  assert.deepEqual(finalB, { ...finalA, temp: 24 });
  assert.equal(finalB.humidity, 85);
  assert.equal(finalA.temp, 30);
  assert.equal(simulate(changed, 42).born, simulate(original, 42).born);
  assert.ok(simulate(changed, 42).wind < simulate(original, 42).wind);
  assert.equal(evidence(simulate(original, 15), simulate(changed, 15)), null);
  assert.equal(evidence(simulate(original, 42), simulate(changed, 42)).best, 0);
});

test("all four guided observations have a measurable difference at the same model time", () => {
  for (const m of missions.slice(0, 4)) {
    const [a, b] = m.options.map((value) =>
      simulate(versionedRun({ ...m.start, [m.key]: value }), m.hours),
    );
    assert.equal(a.hour, b.hour);
    if (m.key === "shear")
      assert.ok(observable(b, m.key) < observable(a, m.key));
    else assert.ok(observable(b, m.key) > observable(a, m.key));
  }
});

test("story covers all five missions and follows the same storm through genesis, threshold crossing and cooling", () => {
  const scenes = Object.fromEntries(
    tutorialScenes.map((scene) => [scene.id, scene]),
  );
  const frame = (id, elapsed) =>
    storyFrame(scenes[id], storyRun(scenes[id]), elapsed ?? scenes[id].seconds);
  assert.equal(tutorialScenes.length, 12);
  assert.equal(
    tutorialScenes.reduce((total, s) => total + s.seconds, 0),
    222,
  );
  assert.deepEqual(
    [...new Set(tutorialScenes.map((s) => s.mission))],
    [1, 2, 3, 4, 5],
  );
  for (const scene of tutorialScenes)
    assert.ok(
      scene.hint && scene.question && scene.answer && scene.line && scene.reply,
    );
  assert.equal(frame("equator-seed").reached, null);
  assert.equal(frame("depression").stage, "depression");
  assert.deepEqual(frame("depression"), frame("typhoon", 0));
  assert.equal(frame("typhoon").stage, "typhoon");
  assert.deepEqual(frame("typhoon"), frame("weaken-cool-water", 0));
  const cooled = frame("weaken-cool-water");
  assert.equal(cooled.reached, frame("typhoon").reached);
  assert.ok(cooled.wind < 17);
  assert.equal(cooled.stage, "weakening");
  const dispersed = simulate(storyRun(scenes["weaken-cool-water"]), 96);
  assert.equal(stageLabel(dispersed), "흩어진 구름");
});
