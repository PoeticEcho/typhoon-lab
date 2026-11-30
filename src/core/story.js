import { addChange, simulate, versionedRun } from "./simulation.js";
import { clamp } from "./ocean.js";
export function storyRun(scene) {
  let run = versionedRun(scene.from);
  const different = Object.keys(scene.to).filter(
    (k) => scene.from[k] !== scene.to[k],
  );
  if (!different.length) return run;
  const transition = Math.min(4, (scene.toHour - scene.fromHour) * 0.55);
  for (let i = 1; i <= 8; i++) {
    const change = {};
    for (const k of different) {
      change[k] =
        typeof scene.to[k] === "number"
          ? scene.from[k] + ((scene.to[k] - scene.from[k]) * i) / 8
          : scene.to[k];
    }
    run = addChange(run, scene.fromHour + (transition * i) / 8, change);
  }
  return run;
}
export function storyFrame(scene, run, elapsed) {
  const u = clamp(elapsed / scene.seconds);
  return simulate(run, scene.fromHour + (scene.toHour - scene.fromHour) * u);
}
