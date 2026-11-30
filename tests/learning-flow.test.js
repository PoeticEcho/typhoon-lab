import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { missions } from "../src/content/missions.js";
import { tutorialScenes } from "../src/content/tutorial.js";
import { readBook, saveBook } from "../src/core/storage.js";
import { showGuided } from "../src/ui/guided.js";
import { lockedPreview, showHome } from "../src/ui/home.js";
import { showLab } from "../src/ui/lab.js";
import { showNotebook } from "../src/ui/notebook.js";
import { showTutorial } from "../src/ui/tutorial.js";

function classroom(t) {
  const dom = new JSDOM("<main></main>", {
    url: "https://school.test/",
    pretendToBeVisual: true,
  });
  const { window } = dom;
  const queue = new Map();
  let request = 0,
    time = 1000,
    controller;
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.localStorage = window.localStorage;
  window.matchMedia = () => ({ matches: true });
  window.HTMLCanvasElement.prototype.getContext = () => null;
  globalThis.requestAnimationFrame = (callback) => {
    queue.set(++request, callback);
    return request;
  };
  globalThis.cancelAnimationFrame = (id) => queue.delete(id);
  function advance(seconds) {
    for (let i = 0; i < seconds * 4; i++) {
      time += 250;
      const queued = [...queue.values()];
      queue.clear();
      for (const callback of queued) callback(time);
    }
  }
  const routes = [],
    messages = [];
  const app = {
    main: document.querySelector("main"),
    book: readBook(),
    closeDialog: null,
    go: (route, params = {}) => routes.push({ route, params }),
    message: (title, message) => messages.push({ title, message }),
  };
  app.book.sound = false;
  const enter = (make) => {
    controller?.destroy?.();
    app.closeDialog?.();
    controller = make(app);
    return controller;
  };
  app.main.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button && !button.disabled)
      controller?.action?.(button.dataset.action, button);
  });
  function press(action) {
    const button = document.querySelector('[data-action="' + action + '"]');
    assert.ok(button && !button.disabled, "enabled control " + action);
    button.click();
  }
  function range(selector, value) {
    const input = document.querySelector(selector);
    assert.ok(input, selector);
    input.value = String(value);
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  }
  t.after(() => {
    controller?.destroy?.();
    app.closeDialog?.();
    dom.window.close();
    for (const key of [
      "window",
      "document",
      "localStorage",
      "requestAnimationFrame",
      "cancelAnimationFrame",
    ])
      delete globalThis[key];
  });
  return { app, advance, enter, press, range, routes, messages };
}

test("the complete story plays with zero input and never grants a mission stamp", (t) => {
  const { app, enter, advance } = classroom(t);
  enter(showTutorial);
  const titles = new Set(),
    stages = new Set();
  for (let i = 0; i < 250 && !app.main.querySelector(".story-end"); i++) {
    titles.add(app.main.querySelector("h1").textContent);
    const stage = app.main
      .querySelector(".stage-read")
      .textContent.split(" · ")[0];
    stages.add(stage);
    advance(1);
  }
  assert.deepEqual(
    [...titles],
    tutorialScenes.map((s) => s.title),
  );
  for (const phase of ["열대저압부", "태풍", "약해진 열대저압부"])
    assert.ok(stages.has(phase), phase);
  assert.ok(app.main.querySelector(".story-end"));
  assert.equal(readBook().tutorialSeen, true);
  assert.deepEqual(app.book.complete, []);
});

test("questions hold the story, automatically rejoin it, and skipping or previewing leaves progress intact", (t) => {
  const { app, enter, advance, press, routes } = classroom(t);
  enter(showTutorial);
  press("story-question");
  assert.ok(!app.main.querySelector(".question-answer").hidden);
  advance(3);
  assert.equal(
    app.main.querySelector("h1").textContent,
    tutorialScenes[0].title,
  );
  advance(23);
  assert.ok(app.main.querySelector(".question-answer").hidden);
  press("pause-story");
  const before = app.main.querySelector(".stage-read").textContent;
  advance(30);
  assert.equal(app.main.querySelector(".stage-read").textContent, before);
  press("next-scene");
  assert.equal(
    app.main.querySelector("h1").textContent,
    tutorialScenes[1].title,
  );
  press("previous-scene");
  press("pause-story");
  advance(1);
  press("story-question");
  press("skip-story");
  assert.deepEqual(routes.at(-1), {
    route: "home",
    params: { focusMissions: true },
  });
  enter(showHome);
  assert.match(
    app.main
      .querySelector('[data-action="mission-5"]')
      .getAttribute("aria-label"),
    /잠금/,
  );
  assert.ok(app.main.querySelector('[data-action="lab"]'));
  lockedPreview(app, missions[3]);
  press("preview-story");
  assert.deepEqual(routes.at(-1), {
    route: "tutorial",
    params: { mission: 4 },
  });
  enter((a) => showTutorial(a, { mission: 4 }));
  assert.equal(
    app.main.querySelector("h1").textContent,
    tutorialScenes.find((s) => s.mission === 4).title,
  );
  assert.deepEqual(readBook().complete, []);
});

test("tapping the speech bubble shows the other speaker before the next scene", (t) => {
  const { app, enter, press } = classroom(t);
  enter(showTutorial);
  press("pause-story");
  const card = app.main.querySelector(".dialogue-card");
  assert.equal(card.dataset.speaker, "mori");
  press("advance-dialogue");
  assert.equal(card.dataset.speaker, "mongsil");
  assert.equal(card.querySelector(".spoken span").textContent, tutorialScenes[0].reply);
  assert.equal(app.main.querySelector("h1").textContent, tutorialScenes[0].title);
  press("advance-dialogue");
  assert.equal(app.main.querySelector("h1").textContent, tutorialScenes[1].title);
});

test("the five-mission journey saves real comparisons and can replay them from the notebook", async (t) => {
  const { app, advance, enter, press, range, messages } = classroom(t);
  for (const m of missions.slice(0, 4)) {
    enter((a) => showGuided(a, m));
    press("m-run-both");
    press("m-finish-both");
    assert.deepEqual(app.book.sessions["m" + m.id].seen, [0, 1]);
    assert.equal(app.main.querySelectorAll(".observed canvas").length, 2);
    assert.equal(app.main.querySelectorAll(".guided-stage .scene-answer").length, 2);
    assert.ok(app.main.querySelector(".guided-hud").textContent.includes(m.prompt));
    press("m-answer-0");
    assert.equal(app.book.complete.length, m.id - 1);
    press("m-answer-1");
    press("m-answer-" + m.rightReason);
    assert.equal(readBook().complete.at(-1), m.id);
  }
  enter((a) => showLab(a, true));
  press("lab-location");
  press("sea-1");
  press("sea-pick");
  assert.match(app.main.querySelector(".location-row").textContent, /150\.0/);
  for (const [name, value] of Object.entries({
    temp: 29,
    humidity: 80,
    shear: 3,
  }))
    range('[data-param="' + name + '"]', value);
  press("lab-seed");
  for (let i = 0; i < 6; i++) press("vp-step");
  await Promise.resolve();
  assert.match(app.main.querySelector(".pane-reading").textContent, /태풍/);
  press("lab-fork");
  press("commit-fork");
  press("lab-quiz");
  assert.match(messages.at(-1).title, /조금 더 관찰/);
  assert.equal(app.book.complete.length, 4);
  for (let i = 0; i < 6; i++) press("vp-step");
  await Promise.resolve();
  assert.match(
    app.main.querySelectorAll(".pane-reading")[0].textContent,
    /태풍/,
  );
  assert.match(
    app.main.querySelectorAll(".pane-reading")[1].textContent,
    /씨앗/,
  );
  press("lab-save");
  assert.equal(app.book.complete.length, 4);
  press("lab-quiz");
  press("finding-1");
  assert.ok(document.querySelector("dialog .feedback").textContent);
  press("finding-0");
  press("finding-0");
  assert.match(messages.at(-1).title, /다섯/);
  assert.deepEqual(readBook().complete, [1, 2, 3, 4, 5]);
  const recorded = readBook().entries;
  assert.equal(recorded.length, 5);
  assert.equal(recorded[0].key, "m5");
  assert.match(recorded[0].finding, /바람 차이.*실험 A/);
  enter(showNotebook);
  press("entry-0");
  advance(1);
  press("pair-1");
  assert.equal(document.querySelector("dialog").dataset.pane, "1");
  assert.equal(document.querySelector("dialog output").value, "24시 00분");
  assert.match(document.querySelector('[data-read="0"]').textContent, /태풍/);
  range("dialog input", 0);
  assert.match(document.querySelector('[data-read="0"]').textContent, /씨앗/);
  assert.equal(document.querySelector("dialog output").value, "00시 00분");
  press("modal-close");
  assert.equal(document.querySelector("dialog"), null);
});

test("single-condition observations resume and then show both answers in one card", (t) => {
  const {app, enter, press} = classroom(t);
  const open = () => enter(a => showGuided(a, missions[0]));
  open();
  press("m-manual");
  press("m-select-1");
  press("vp-step");
  assert.equal(app.main.querySelectorAll(".seen-badge").length,0);
  press("vp-step");
  open();
  assert.match(app.main.querySelector('[data-action="m-select-1"]').textContent, /완료/);
  press("m-select-0");
  press("m-select-1");
  assert.equal(app.main.querySelector(".timeline input").value, "8");
  press("m-select-0");
  press("vp-step");
  press("vp-step");
  assert.equal(app.main.querySelectorAll(".pane-title .seen-badge").length,2);
  const canvas = app.main.querySelector("canvas");
  press("m-answer-0");
  assert.equal(app.book.sessions.m1.answerStep,0);
  press("m-answer-1");
  assert.equal(app.book.sessions.m1.answerStep,1);
  assert.equal(app.main.querySelectorAll(".scene-answer").length,0);
  assert.equal(app.main.querySelector("canvas"),canvas);
  assert.ok(app.main.querySelector(".guided-hud h2").textContent.includes(missions[0].reasonPrompt));
});

test("one central button runs both conditions, and playback can pause and resume", (t) => {
  const {app, advance, enter, press} = classroom(t);
  const open = () => enter(a => showGuided(a, missions[0]));
  open();
  assert.equal(app.main.querySelectorAll('[data-action="m-run-both"]').length,1);
  assert.ok(app.main.querySelector('.guided-stage [data-action="m-run-both"]'));
  press("m-run-both");
  advance(1);
  const partial = Number(app.main.querySelector(".timeline input").value);
  assert.ok(partial > 0 && partial < missions[0].hours);
  press("m-run-both");
  advance(6);
  assert.equal(Number(app.main.querySelector(".timeline input").value),partial);
  open();
  press("m-run-both");
  advance(6);
  assert.deepEqual(app.book.sessions.m1.seen,[0,1]);
  assert.equal(app.main.querySelector(".timeline input").value,"8");
  press("m-answer-1");
  assert.deepEqual(app.book.complete,[]);
  press("m-answer-0");
  assert.deepEqual(readBook().complete,[1]);
  assert.match(app.main.querySelector(".lesson-transfer").textContent,/눈에 보이지 않아/);
  assert.ok(app.main.querySelector('.guided-hud [data-action="mission-2"]'));
});

test("free experiments are independent of the guided mission and can save an observation without genesis", (t) => {
  const { app, enter, press, range } = classroom(t);
  enter((a) => showLab(a, false));
  press("lab-fork");
  press("pick-temp");
  range(".fork-value input", 27);
  assert.equal(
    document.querySelector('[data-action="commit-fork"]').disabled,
    true,
  );
  range(".fork-value input", 30);
  press("commit-fork");
  press("vp-step");
  press("lab-save");
  assert.equal(readBook().entries[0].key, "lab");
  assert.deepEqual(readBook().complete, []);
  enter((a) => showLab(a, false));
  assert.equal(app.main.querySelectorAll("canvas").length, 2);
  press("lab-back");
  assert.equal(app.main.querySelectorAll("canvas").length, 1);
  saveBook(app.book);
  assert.equal(readBook().sessions.lab.hour, 0);
});

test("mission five also accepts a seed placed from the map and a second route in which only B develops", async (t) => {
  const { app, enter, press, range, messages } = classroom(t);
  app.book.complete = [1, 2, 3, 4];
  enter((a) => showLab(a, true));
  press("lab-location");
  press("sea-0");
  press("sea-seed");
  assert.equal(
    app.main.querySelector(".seed-button").getAttribute("aria-pressed"),
    "true",
  );
  press("vp-step");
  for (const [name, value] of Object.entries({
    temp: 29,
    humidity: 80,
    shear: 20,
  }))
    range('[data-param="' + name + '"]', value);
  for (let i = 0; i < 5; i++) press("vp-step");
  press("lab-fork");
  range("[data-time]", 4);
  assert.match(document.querySelector(".fork-note").textContent, /20.*3/);
  press("commit-fork");
  for (let i = 0; i < 6; i++) press("vp-step");
  await Promise.resolve();
  assert.match(
    app.main.querySelectorAll(".pane-reading")[0].textContent,
    /씨앗/,
  );
  assert.match(
    app.main.querySelectorAll(".pane-reading")[1].textContent,
    /태풍/,
  );
  press("lab-quiz");
  press("finding-0");
  press("finding-1");
  assert.match(messages.at(-1).title, /다섯/);
  assert.match(readBook().entries[0].finding, /실험 B/);
  assert.deepEqual(readBook().complete, [1, 2, 3, 4, 5]);
});
