import { parameters } from "../content/missions.js";
import {
  addChange,
  environmentAt,
  MODEL_VERSION,
  simulate,
  stageLabel,
  versionedRun,
} from "../core/simulation.js";
import { coordinates, defaults, newSea } from "../core/ocean.js";
import { comparisonFields } from "../core/findings.js";
import { markComplete, recordEntry, saveBook } from "../core/storage.js";
import { talk } from "../core/voice.js";
import { art, btn, dialog, escapeHTML, icon } from "./dom.js";
import { createViewer } from "./viewer.js";
import { chooseSea } from "./map.js";
import { askFinding, chooseFork } from "./fork.js";
export function showLab(app, mission) {
  const key = mission ? "m5" : "lab",
    prior = app.book.sessions[key];
  const s =
    prior?.version === MODEL_VERSION
      ? { ...prior }
      : {
          version: MODEL_VERSION,
          run: versionedRun(defaults),
          hour: 0,
          view: "top",
          pair: null,
        };
  let viewer,
    feedback = "",
    oldStage = "",
    savedHour = -1;
  const title = mission ? "내 손으로 만드는 태풍" : "자유 실험실";
  app.main.innerHTML = `<div class="lesson-top"><span class="chapter">${icon(mission ? "compass" : "flask", 17)} ${mission ? "탐험 미션 05 / 05" : "북서태평양 바다 관측소"}</span>${btn("탐험 기지", "home", { kind: "text-btn", symbol: "home" })}</div><div class="story-heading"><h1 tabindex="-1">${title}</h1></div><div class="lab-layout"><div class="sim-card"></div><aside class="control-panel"></aside></div>`;
  const side = app.main.querySelector("aside");
  function persist() {
    app.book.sessions[key] = { ...s, view: viewer?.view || s.view };
    saveBook(app.book);
  }
  function say(msg) {
    feedback = msg;
    const msgEl = side.querySelector(".feedback");
    if (msgEl) msgEl.textContent = msg;
  }
  function showSide() {
    if (s.pair) {
      const label = comparisonFields[s.pair.key].label;
      side.innerHTML = `<div class="speaker"><img src="${art("mongsil")}" alt=""><strong>두 바다의 관찰</strong></div><h2>무엇이 달라졌을까?</h2>
      <p>실험 B에서 <b>${label}</b> 하나를 바꿨어. 모형 ${s.pair.forkHour}시간부터 차이를 살펴봐.</p>
      <div class="flow-actions">${btn("내 발견 붙이기", "lab-quiz", { kind: "coral", symbol: "book" })}${btn("이 장면만 기록", "lab-save", { symbol: "notebook" })}${btn("관찰 시간 늘리기", "lab-extend", { symbol: "clock", disabled: s.pair.limit >= 96 })}${btn("조건 다시 고르기", "lab-refork", { kind: "text-btn", symbol: "copy" })}${btn("내 바다로 돌아가기", "lab-back", { kind: "text-btn", symbol: "back" })}</div><p class="feedback" role="status">${escapeHTML(feedback)}</p>`;
      return;
    }
    const env = environmentAt(s.run, s.hour);
    side.innerHTML = `<div class="controls-title"><h2>바다 조작대</h2>${btn("힌트", "lab-hint", { kind: "text-btn", symbol: "chat" })}</div>
    <button class="location-row" data-action="lab-location">${icon("map", 21)}<span>실험 해역<small>${coordinates(env.lat, env.lon)}</small></span><b>선택</b></button>
    <div class="param-set">${Object.entries(parameters)
      .map(
        ([k, p]) =>
          `<label class="param"><span>${icon(p.icon, 18)} ${p.label}</span><output data-value="${k}">${env[k]}${p.unit}</output><input type="range" aria-label="${p.label}" data-param="${k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${env[k]}"></label>`,
      )
      .join("")}</div>
    <button class="btn seed-button" data-action="lab-seed" draggable="true" aria-pressed="${env.seeded}">${icon("storm")} ${env.seeded ? "씨앗을 놓았어" : "구름 씨앗 놓기"}</button>
    <div class="flow-actions">${btn("조건 하나 바꿔 비교", "lab-fork", { kind: "primary", symbol: "copy" })}</div><p class="feedback" role="status">${escapeHTML(feedback || (mission ? "씨앗을 태풍으로 키우고 짝 실험에서 달라진 모습을 찾아봐." : "바다를 고르고 조건을 바꾼 뒤 시간을 흘려 봐."))}</p>
    <div class="small-actions">${btn("같은 바다 다시", "lab-reset", { kind: "text-btn", symbol: "restart" })}${btn("새 바다", "lab-new", { kind: "text-btn", symbol: "waves" })}</div>`;
  }
  function setup() {
    const pair = s.pair;
    viewer.setup({
      runs: pair ? [pair.a, pair.b] : [s.run],
      names: pair
        ? ["실험 A · 처음 조건", "실험 B · 바꾼 조건"]
        : ["내가 고른 바다"],
      limit: pair ? pair.limit : 96,
      hour: s.hour,
      view: s.view,
    });
    showSide();
  }
  function edit(change) {
    viewer.pause();
    s.run = addChange(s.run, s.hour, change);
    viewer.updateRuns([s.run]);
    persist();
  }
  const onInput = (e) => {
    const name = e.target.dataset.param;
    if (name) {
      side.querySelector('[data-value="' + name + '"]').value =
        e.target.value + parameters[name].unit;
      edit({ [name]: Number(e.target.value) });
      say(parameters[name].label + "를 바꿨어. 시간을 흘려 봐.");
    }
  };
  side.addEventListener("input", onInput);
  function seed() {
    if (!s.pair && !environmentAt(s.run, s.hour).seeded) {
      edit({ seeded: true });
      feedback = "조금 도는 씨앗을 놓았어. 조건이 모여야 자랄 수 있어.";
      showSide();
      talk(feedback, app.book.sound);
    }
  }
  const holder = app.main.querySelector(".sim-card");
  function drop(e) {
    e.preventDefault();
    if (e.dataTransfer?.getData("text/plain") === "bada-seed") seed();
  }
  holder.addEventListener("dragover", (e) => e.preventDefault());
  holder.addEventListener("drop", drop);
  side.addEventListener("dragstart", (e) => {
    if (e.target.closest('[data-action="lab-seed"]'))
      e.dataTransfer?.setData("text/plain", "bada-seed");
  });
  function updated(h) {
    s.hour = h;
    if (!s.pair && side.querySelector("[data-param]")) {
      const env = environmentAt(s.run, h);
      for (const [k, p] of Object.entries(parameters)) {
        const input = side.querySelector('[data-param="' + k + '"]');
        if (document.activeElement !== input) {
          input.value = env[k];
          side.querySelector('[data-value="' + k + '"]').value =
            env[k] + p.unit;
        }
      }
      const seedButton = side.querySelector(".seed-button");
      if (
        seedButton &&
        seedButton.getAttribute("aria-pressed") !== String(env.seeded)
      ) {
        seedButton.setAttribute("aria-pressed", env.seeded);
        seedButton.innerHTML =
          icon("storm") + (env.seeded ? "씨앗을 놓았어" : "구름 씨앗 놓기");
      }
      const f = simulate(s.run, h);
      if (oldStage !== f.stage) {
        oldStage = f.stage;
        if (f.stage === "typhoon")
          say("태풍이 태어났어! 이 바다를 복제해서 조건 하나를 바꿔 봐.");
      }
    }
    if (Math.floor(h / 3) !== savedHour) {
      savedHour = Math.floor(h / 3);
      persist();
    }
  }
  viewer = createViewer(holder, { onHour: updated });
  setup();
  const flush = () => {
    if (document.hidden) persist();
  };
  document.addEventListener("visibilitychange", flush);
  window.addEventListener("pagehide", persist);
  function compare() {
    viewer.pause();
    chooseFork(app, s.run, s.pair ? s.pair.limit : s.hour, (pair) => {
      s.view = viewer.view;
      s.sourceHour = s.pair ? s.sourceHour : s.hour;
      s.pair = pair;
      s.hour = 0;
      feedback = "시간을 흘려 두 바다를 나란히 관찰해 봐.";
      setup();
      persist();
    });
  }
  function storeFinding(finding, earned = false) {
    const pair = s.pair;
    recordEntry(app.book, {
      key,
      title,
      a: pair.a,
      b: pair.b,
      names: ["처음 조건", "바꾼 조건"],
      view: viewer.view,
      hour: s.hour,
      finding,
    });
    if (mission && earned) {
      markComplete(app.book, 5);
      app.message(
        "다섯 관찰 도장을 모두 모았어!",
        escapeHTML(finding) + "<br>관찰 일지에 두 바다를 남겼어.",
      );
    } else {
      say("관찰 일지에 두 장면을 남겼어.");
      talk("관찰 일지에 남겼어.", app.book.sound);
    }
    persist();
  }
  return {
    action(a) {
      if (viewer.action(a)) {
        s.view = viewer.view;
        persist();
        return;
      }
      if (a === "lab-location") {
        viewer.pause();
        chooseSea(
          app,
          environmentAt(s.run, s.hour),
          (loc, plant) => {
            const env = environmentAt(s.run, s.hour);
            if (env.lat !== loc.lat || env.lon !== loc.lon) {
              s.run = versionedRun({
                ...env,
                ...loc,
                seeded: false,
                land: false,
              });
              s.hour = 0;
              feedback = "새 위치의 바다에서 관찰을 시작해.";
              setup();
              persist();
            }
            if (plant) seed();
          },
          { canPlaceSeed: true },
        );
      }
      if (a === "lab-seed") seed();
      if (a === "lab-new" || a === "lab-reset") {
        viewer.pause();
        const env = a === "lab-new" ? newSea() : s.run.base;
        s.run = versionedRun({ ...env, seeded: false, land: false });
        s.hour = 0;
        s.pair = null;
        feedback = "다시 관찰할 준비가 됐어.";
        setup();
        persist();
      }
      if (a === "lab-hint") {
        const e = environmentAt(s.run, s.hour);
        const hint = !e.seeded
          ? "조금씩 도는 구름 씨앗을 놓아 봐."
          : Math.abs(e.lat) < 5
            ? "적도에서 북쪽으로 조금 떨어진 바다도 살펴볼까?"
            : e.temp < 27
              ? "바다 온도를 올리면 수증기 표식이 어떻게 바뀔까?"
              : e.humidity < 70
                ? "구름 곁의 공기를 조금 더 촉촉하게 해 볼까?"
                : e.shear > 10
                  ? "높은 곳과 낮은 곳의 바람 차이를 줄여 봐."
                  : "조건이 모였어. 시간을 흘려 바람계를 지켜봐.";
        say(hint);
        talk(hint, app.book.sound);
      }
      if (a === "lab-fork" || a === "lab-refork") compare();
      if (a === "lab-back") {
        s.pair = null;
        s.hour = s.sourceHour || 0;
        feedback = "처음 만든 바다로 돌아왔어.";
        setup();
        persist();
      }
      if (a === "lab-extend") {
        s.pair.limit = Math.min(96, s.pair.limit + 24);
        setup();
        persist();
      }
      if (a === "lab-save" && s.pair)
        storeFinding(
          "모형 " +
            s.hour +
            "시간, " +
            comparisonFields[s.pair.key].label +
            "를 바꾼 두 바다를 관찰했어.",
        );
      if (a === "lab-quiz" && s.pair) {
        viewer.pause();
        askFinding(
          app,
          s.pair,
          s.hour,
          mission,
          (f) => storeFinding(f, true),
          viewer.view,
        );
      }
    },
    destroy() {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", persist);
      s.view = viewer.view;
      persist();
      viewer.destroy();
    },
  };
}
