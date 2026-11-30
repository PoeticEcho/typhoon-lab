import {
  genesisPotential,
  intensityTendency,
  pressureDeficit,
} from "./upstream.ts";
import { clamp, defaults, locationWeight, normalize } from "./ocean.js";
import { elapsedTime } from "./time.js";

export const MODEL_VERSION = "bada-edu-1.0";
export const DT = 0.25;
export const MAX_HOURS = 96;
export const versionedRun = (env = defaults) => ({
  version: MODEL_VERSION,
  base: normalize(env),
  actions: [],
});
export const hourTick = (value) =>
  Math.round(clamp(Number(value) || 0, 0, MAX_HOURS) * 4);
export function environmentAt(run, hour) {
  let result = { ...run.base };
  for (const a of run.actions) {
    if (a.tick > hourTick(hour)) break;
    Object.assign(result, a.change);
  }
  return normalize(result);
}
export function addChange(run, hour, change) {
  const tick = hourTick(hour);
  const actions = run.actions.map((a) => ({
    tick: a.tick,
    change: { ...a.change },
  }));
  const found = actions.find((a) => a.tick === tick);
  if (found) Object.assign(found.change, change);
  else {
    actions.push({ tick, change: { ...change } });
    actions.sort((a, b) => a.tick - b.tick);
  }
  return { ...run, actions };
}
// At a comparison fork the chosen input replaces later values of that input only.
export function forkChange(run, hour, change) {
  const tick = hourTick(hour),
    keys = new Set(Object.keys(change));
  const actions = run.actions
    .map((a) => ({
      tick: a.tick,
      change:
        a.tick < tick
          ? { ...a.change }
          : Object.fromEntries(
              Object.entries(a.change).filter(([k]) => !keys.has(k)),
            ),
    }))
    .filter((a) => Object.keys(a.change).length);
  return addChange({ ...run, actions }, hour, change);
}
export function stageLabel(frame) {
  if (frame.ended) return "흩어진 구름";
  if (frame.stage === "weakening")
    return frame.wind >= 17 ? "약해지는 태풍" : "약해진 열대저압부";
  return {
    quiet: "바다 관찰 중",
    seed: "구름 씨앗",
    depression: "열대저압부",
    typhoon: "태풍",
  }[frame.stage];
}
export function windText(wind) {
  return wind < 17 && wind >= 16.95 ? "17 미만" : wind.toFixed(1);
}
// Describe the same four model observables drawn on the canvas in ten relative steps.
export function describeScene(frame, view) {
  const scale = (value) => Math.round(value * 10) + "칸";
  if (view === "top")
    return (
      "바람이 한 중심으로 모인 정도 " +
      scale(frame.organization) +
      ", 구름 양 " +
      scale(frame.cloud)
    );
  return (
    "수증기 표식 " +
    scale(frame.evaporation) +
    ", 구름 양 " +
    scale(frame.cloud) +
    ", 구름이 옆으로 밀린 정도 " +
    scale(frame.offset)
  );
}
export function modelTime(hour) {
  return elapsedTime(hourTick(hour) * DT);
}
export function observationText(frame) {
  if (frame.born === null) return stageLabel(frame);
  return stageLabel(frame) + " · " + windText(frame.wind) + " m/s";
}
function coreInput(e) {
  return {
    temperature: e.temp,
    humidity: e.humidity / 100,
    shear: e.shear,
    pressure: e.seeded ? 1004 : 1010,
    land: e.land,
    airHeating: 0,
    updraft: 0,
    instability: 0,
    drying: Math.max(0, (65 - e.humidity) / 100),
    cooling: Math.max(0, 27 - e.temp),
  };
}
function makeState() {
  return {
    hour: 0,
    progress: 0,
    wind: 0,
    born: null,
    reached: null,
    ended: false,
    peak: 0,
    cloud: 0.09,
    offset: 0,
    weakening: false,
  };
}
function advance(s, env) {
  const input = coreInput(env);
  const evap = env.land ? 0 : clamp((env.temp - 16) / 17);
  const humid = clamp((env.humidity - 30) / 65);
  const target = clamp(
    (0.04 + 0.93 * humid * humid) * (0.4 + 0.6 * evap) +
      (s.born !== null ? 0.12 : 0),
  );
  s.cloud +=
    (target - s.cloud) * (1 - Math.exp(-DT / (target > s.cloud ? 2.8 : 1.8)));
  s.offset +=
    (clamp((env.shear - 1) / 20) - s.offset) * (1 - Math.exp(-DT / 2.3));
  if (s.born === null) {
    const gp = genesisPotential(input, env.lat) * locationWeight(env.lat);
    const rate =
      env.seeded && !env.land && gp >= 0.9
        ? clamp((gp - 0.9) / 0.5, 0.25, 1.5)
        : -0.5;
    s.progress = clamp(s.progress + rate * DT, 0, 12);
    if (s.progress >= 12) {
      s.born = s.hour + DT;
      s.wind = 13;
    }
  } else if (!s.ended) {
    const delta = intensityTendency(input, s.wind, env.land ? 1 : 0) * DT;
    s.wind = Math.max(0, s.wind + delta);
    s.weakening = delta < -0.001 && s.reached !== null;
    if (s.wind < 7) {
      s.ended = true;
      s.wind = 0;
    }
    if (s.wind >= 17 && s.reached === null) s.reached = s.hour + DT;
  }
  s.peak = Math.max(s.peak, s.wind);
  s.hour += DT;
}
function picture(s, e) {
  const stage = s.ended
    ? "quiet"
    : s.born === null
      ? e.seeded
        ? "seed"
        : "quiet"
      : s.weakening
        ? "weakening"
        : s.wind >= 17
          ? "typhoon"
          : "depression";
  return {
    ...e,
    hour: s.hour,
    wind: s.wind,
    stage,
    ended: s.ended,
    born: s.born,
    reached: s.reached,
    peak: s.peak,
    pressure:
      (e.seeded ? 1004 : 1010) -
      (s.born !== null ? pressureDeficit(s.wind) : 0),
    evaporation: e.land ? 0 : clamp((e.temp - 16) / 17),
    cloud: s.cloud,
    offset: s.offset,
    organization: s.ended
      ? 0
      : s.born !== null
        ? clamp(
            0.53 + 0.33 * clamp(s.wind / 32) + 0.14 * s.cloud - 0.26 * s.offset,
          )
        : clamp(
            (s.progress / 12) * 0.64 +
              (e.seeded ? 0.1 * locationWeight(e.lat) : 0),
          ),
    progress: s.progress,
  };
}
export function simulate(run, hour = 0) {
  const ticks = hourTick(hour),
    s = makeState();
  let env = normalize(run.base),
    i = 0;
  for (let t = 0; t <= ticks; t++) {
    while (i < run.actions.length && run.actions[i].tick <= t)
      env = normalize({ ...env, ...run.actions[i++].change });
    if (t < ticks) advance(s, env);
  }
  return picture(s, env);
}
export function observable(frame, key) {
  return {
    temp: frame.evaporation,
    humidity: frame.cloud,
    lat: frame.organization,
    shear: frame.offset,
  }[key];
}
