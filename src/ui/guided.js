import { shearSymbol } from "./picture-choice.js";
import { simulate, observable, versionedRun, MODEL_VERSION } from "../core/simulation.js";
import { markComplete, recordEntry, saveBook } from "../core/storage.js";
import { talk } from "../core/voice.js";
import { art, btn, escapeHTML, icon } from "./dom.js";
import { createViewer } from "./viewer.js";

export function showGuided(app, m) {
  const key = "m" + m.id;
  const old = app.book.sessions[key];
  const fresh = { version: MODEL_VERSION, selected: 0, manual: false, batch: false, seen: [],
    phase: "experiment", hour: 0, answerStep: 0, finished: false };
  const s = old?.version === MODEL_VERSION && !old.finished
    ? { ...fresh, ...old, seen: [...old.seen], manual: old.manual ?? old.seen.length > 0 }
    : fresh;
  const runs = m.options.map(option => versionedRun({ ...m.start, [m.key]: option }));
  const metrics = runs.map(run => observable(simulate(run, m.hours), m.key));
  const correct = Number(m.key === "shear" ? metrics[1] < metrics[0] : metrics[1] > metrics[0]);
  const guide = ["물 위로 올라가는 점을 살펴봐.", "두 공기에서 구름이 어떻게 자라는지 살펴봐.",
    "적도와 북위 16도에서 바람이 휘는 모습을 살펴봐.", "위와 아래의 바람이 구름을 어떻게 움직이는지 살펴봐."][m.id - 1];
  const letters = ["A", "B"];
  const manual = () => s.phase === "experiment" && s.manual;
  let feedback = "";

  app.main.innerHTML = `<div class="lesson-top"><span class="chapter">${icon("compass", 17)} 탐험 미션 0${m.id} / 05</span><div class="lesson-links">${btn("다시 듣기", "m-read", { kind: "text-btn", symbol: "volume" })}${btn("탐험 기지", "home", { kind: "text-btn", symbol: "home" })}</div></div>
  <div class="story-heading"><h1 tabindex="-1">${m.title}</h1></div><div class="lab-layout guided-layout"><section class="sim-card" aria-label="실험 관찰창"></section></div>`;
  const card = app.main.querySelector(".sim-card");
  const viewer = createViewer(card, { onHour: h => { s.hour = h; }, onEnd: observed });
  const stage = document.createElement("div");
  stage.className = "guided-stage";
  const panes = card.querySelector(".view-panes");
  panes.before(stage);
  stage.append(panes);
  stage.insertAdjacentHTML("beforeend", '<div class="guided-intro" hidden></div>');
  card.querySelector(".viewer-top .chapter").outerHTML = '<div class="guided-mode"></div>';
  card.querySelector(".timeline").insertAdjacentHTML("beforeend", '<div class="guided-playback"></div>');
  card.insertAdjacentHTML("beforeend", '<section class="guided-hud" aria-label="미션 안내" hidden></section>');
  const intro = card.querySelector(".guided-intro");
  const hud = card.querySelector(".guided-hud");
  const controls = card.querySelector(".guided-playback");
  const toolbar = card.querySelector(".guided-mode");
  const viewerTop = toolbar.parentElement;
  const holder = card.querySelector(".compare-holder");
  const persist = () => {
    app.book.sessions[key] = { ...s, view: viewer.view || s.view || m.view };
    saveBook(app.book);
  };

  function actionButton(label, action, kind = "soft", symbol = "") {
    return btn(label, action, { kind, symbol });
  }
  function conditionTab(i) {
    const title = letters[i] + " · " + m.names[i] + " " + m.options[i] + m.unit;
    return btn(escapeHTML(title) + (s.seen.includes(i) ? '<small class="seen-badge">✓ 완료</small>' : ""),
      "m-select-" + i, { kind:"tab", attrs:'aria-pressed="' + (s.selected === i) + '"' });
  }
  function playButton() {
    return actionButton(!s.batch ? "두 실험 함께 돌리기" : viewer.playing ? "잠깐 멈춤" : "비교 계속 보기",
      "m-run-both", "primary", viewer.playing ? "pause" : "play");
  }
  function promptTitle(text) {
    return '<div class="guided-question"><img src="' + art("mongsil") + '" alt=""><div><small>몽실의 질문</small><h2 tabindex="-1">' +
      escapeHTML(text) + '</h2></div></div>';
  }
  function panel() {
    const active = document.activeElement;
    const restoreFocus = card.contains(active);
    const choice = s.phase === "compare" && !s.answerStep;
    card.dataset.guided = manual() ? "manual" : s.phase === "experiment" ? (s.batch ? "observe" : "ready") : s.phase;
    card.dataset.mission = String(m.id);
    card.querySelectorAll(".timeline input, .player-buttons button").forEach(control => {
      control.disabled = !manual();
    });
    toolbar.innerHTML = s.phase === "experiment"
      ? actionButton(manual() ? "함께 보기" : "한 조건씩 보기", manual() ? "m-quick" : "m-manual", "text-btn")
      : "";
    viewerTop.hidden = s.phase !== "experiment";
    holder.innerHTML = manual() ? '<div class="condition-tabs" role="group" aria-label="관찰할 조건">' +
      m.options.map((_, i) => conditionTab(i)).join("") + '</div>' : "";
    controls.innerHTML = s.phase === "experiment" && s.batch ? playButton() +
      actionButton("결과 보기", "m-finish-both", "soft", "next") : "";
    intro.hidden = card.dataset.guided !== "ready";
    intro.innerHTML = intro.hidden ? "" : '<p>' + guide + "</p>" + playButton();

    panes.querySelectorAll(".observed").forEach((figure, i) => {
      const index = manual() ? s.selected : i;
      const heading = figure.querySelector(".pane-title");
      heading.querySelector(".seen-badge")?.remove();
      if (s.seen.includes(index)) heading.insertAdjacentHTML("beforeend", '<span class="seen-badge">✓ 관찰 완료</span>');
      figure.querySelector(".scene-answer")?.remove();
      if (choice) figure.insertAdjacentHTML("beforeend", btn("<span>" + letters[i] + " 고르기</span>", "m-answer-" + i, {
        kind: "scene-answer", attrs: 'aria-label="실험 ' + letters[i] + ' · ' + escapeHTML(m.names[i]) + ' 고르기"'
      }));
    });
    hud.hidden = s.phase === "experiment" && !manual();
    if (s.phase === "done") {
      hud.innerHTML = '<div class="guided-question"><img src="' + art("mission-" + m.id) +
        '" alt=""><h2 tabindex="-1">관찰 도장을 모았어!</h2></div><p class="lesson-transfer">' +
        escapeHTML(m.result + " " + m.transfer) + '</p><div class="guided-actions">' +
        actionButton("다음 미션", "mission-" + (m.id + 1), "coral", "compass") +
        actionButton("다시 해보기", "m-restart", "text-btn", "restart") + '</div>';
    } else if (s.phase === "compare") {
      hud.innerHTML = promptTitle(choice ? m.prompt : m.reasonPrompt) +
        (choice ? "" : '<div class="guided-actions" role="group" aria-label="이유 고르기">' +
          m.reason.map((reason, i) => actionButton((m.id === 4 ? shearSymbol(i === 0) : "") + escapeHTML(reason),
            "m-answer-" + i)).join("") + "</div>") +
        '<p class="feedback" role="status">' + escapeHTML(feedback || (choice ? "위에서 A 또는 B 그림을 골라 봐." : "그림을 보며 이유를 골라 봐.")) +
        '</p>' + actionButton("힌트 듣기", "m-hint", "text-btn", "volume");
    } else if (manual()) {
      hud.innerHTML = '<p class="feedback" role="status">' +
        escapeHTML(feedback || "바다 A와 B를 한 곳씩 관찰해 봐.") + '</p>';
    } else hud.innerHTML = "";

    if (restoreFocus && !active.isConnected) {
      const same = [...card.querySelectorAll("[data-action]")].find(b => b.dataset.action === active.dataset.action && !b.disabled);
      (same || hud.querySelector("h2") || controls.querySelector("button") || intro.querySelector("button"))
        ?.focus({ preventScroll: true });
    }
  }
  function setup() {
    const pair = !manual();
    viewer.setup({
      runs: pair ? runs : [runs[s.selected]],
      names: (pair ? [0, 1] : [s.selected]).map(i => letters[i] + " · " + m.names[i]),
      paneValues: (pair ? [0, 1] : [s.selected]).map(i => m.options[i] + m.unit),
      focusKey: m.key,
      limit: m.hours,
      fixedView: true,
      view: m.view,
      hour: s.hour,
    });
    panel();
  }
  function finishBatch() {
    viewer.pause();
    s.batch = false;
    s.seen = [0, 1];
    s.phase = "compare";
    viewer.seek(m.hours, { notify: false });
    feedback = "";
    panel();
    talk(m.prompt, app.book.sound, "몽실");
    persist();
  }
  function observed() {
    if (s.phase !== "experiment") return;
    if (s.batch) { finishBatch(); return; }
    if (!s.seen.includes(s.selected)) s.seen.push(s.selected);
    if (s.seen.length === 2) {
      s.phase = "compare";
      s.hour = m.hours;
      setup();
      talk(m.prompt, app.book.sound, "몽실");
    } else {
      feedback = "관찰 완료! 다른 조건을 골라 봐.";
      panel();
    }
    persist();
  }
  function selectCondition(i) {
    if (!manual() || i === s.selected) return;
    s.selected = i;
    s.hour = s.seen.includes(i) ? m.hours : 0;
    feedback = "";
    setup();
    card.querySelector('[data-action="m-select-' + i + '"]')?.focus({ preventScroll: true });
    persist();
  }
  function runBoth() {
    if (s.phase !== "experiment" || manual()) return;
    if (viewer.playing) viewer.pause();
    else {
      if (!s.batch) viewer.seek(0, { notify: false });
      s.batch = true;
      viewer.playToEnd(m.hours / 4.2);
    }
    panel();
    persist();
  }
  function speak() {
    const words = s.phase === "done" ? m.result + " " + m.transfer : s.phase === "compare"
      ? s.answerStep ? m.reasonPrompt + " " + m.reason.join(", ") : m.prompt : guide;
    talk(words, app.book.sound, s.phase === "compare" ? "몽실" : "모리");
  }
  function answer(i) {
    if (s.phase !== "compare") return;
    if (i !== (s.answerStep ? m.rightReason : correct)) {
      feedback = m.hint;
      panel();
      talk(feedback, app.book.sound, "몽실");
      return;
    }
    if (!s.answerStep) {
      s.answerStep = 1;
      feedback = "";
      panel();
      speak();
      persist();
      return;
    }
    s.finished = true;
    s.phase = "done";
    markComplete(app.book, m.id);
    recordEntry(app.book, { key, title:m.title, a:runs[0], b:runs[1], names:m.names,
      hour:m.hours, view:viewer.view, finding:m.result });
    panel();
    speak();
    persist();
  }
  const flush = () => {
    if (document.hidden) { viewer.pause(); if (s.batch) panel(); persist(); }
  };
  document.addEventListener("visibilitychange", flush);
  window.addEventListener("pagehide", persist);
  setup();
  if (s.phase === "experiment" && !s.batch) speak();

  return {
    action(a) {
      if (a === "m-run-both") { runBoth(); return; }
      if (a === "m-finish-both" && s.batch) { finishBatch(); return; }
      if ((a === "m-manual" || a === "m-quick") && s.phase === "experiment") {
        s.manual = a === "m-manual";
        s.batch = false;
        s.hour = manual() && s.seen.includes(s.selected) ? m.hours : 0;
        feedback = "";
        setup();
        persist();
        return;
      }
      if (a.startsWith("m-select-")) { selectCondition(Number(a.slice(-1))); return; }
      if (a.startsWith("m-answer-")) { answer(Number(a.slice(-1))); return; }
      if (a === "m-read") speak();
      if (a === "m-hint") { feedback = m.hint; panel(); talk(m.hint, app.book.sound, "몽실"); }
      if (a === "m-restart") { s.finished = true; app.go("mission", { id: m.id, restart: true }); return; }
      if (manual() && viewer.action(a)) persist();
    },
    destroy() {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", persist);
      persist();
      viewer.destroy();
    }
  };
}
