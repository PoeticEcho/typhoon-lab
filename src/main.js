import "./style.css";
import "./screen.css";
import "./world/world.css";
import "./expedition.css";
import {installScreen,mountScreen} from "./ui/fixed-screen.js";
import {researchUnlocked} from "./world/challenges.js";
import {showWorld} from "./world/room.js";
import {showArchive} from "./atlas/room.js";
import {showVoyage} from "./voyage/room.js";
import { missionById } from "./content/missions.js";
import { readBook, saveBook } from "./core/storage.js";
import { stopVoice } from "./core/voice.js";
import { btn, dialog, icon } from "./ui/dom.js";
import { showHome, lockedPreview } from "./ui/home.js";
import { showTutorial } from "./ui/tutorial.js";
import { showGuided } from "./ui/guided.js";
import { showLab } from "./ui/lab.js";
import { showNotebook } from "./ui/notebook.js";

import { installRecordedVoice } from "./core/recorded-voice.js";
import voiceTracks from "./content/voice-tracks.json";
import { openVoiceSettings } from "./ui/voice-settings.js";
installRecordedVoice(window, voiceTracks);
const expedition = document.getElementById("expedition");
const expeditionTitle = document.getElementById("expedition-title");
const startTitle = document.title;
const root = document.getElementById("app");
root.innerHTML = `<header class="site-header"><div class="nav-wrap"><button class="to-expedition" data-action="start" aria-label="메인 · 태풍탐험대 체험 선택"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M2 11 12 2l10 9M4 9v12h5v-7h6v7h5V9"/></svg>메인</button><button class="brand" data-action="home" aria-label="태풍아 불어라! 탐험 기지"><img src="./brand/mori-icon-48.png" alt=""><span>태풍아 불어라!</span></button>
<nav aria-label="관측소 메뉴"><button data-action="home">${icon("compass")}<span>탐험 기지</span></button><button data-action="lab">${icon("flask")}<span>자유 실험실</span></button><button data-action="notebook">${icon("notebook")}<span>관찰 일지</span></button></nav>
<div class="sound-controls"><button class="sound-button" data-action="toggle-sound"></button><button class="voice-settings" data-action="voice-settings" title="목소리 설정" aria-label="목소리 설정" aria-haspopup="dialog">⌄</button></div></div></header><main id="main" class="shell" tabindex="-1"></main>
<footer class="site-footer"><span>${icon("waves", 18)} 어린이 바다 관측소</span><button data-action="credits">만든 사람들 · 자료</button></footer>`;
installScreen(root);
let unmountScreen=()=>{};
const app = {
  book: readBook(),
  main: root.querySelector("main"),
  active: null,
  route: "",
  closeDialog: null,
  go,
  message(title, body) {
    dialog(app, title, "<p>" + body + "</p>");
  },
};
document.querySelector(".skiplink").addEventListener("click", (event) => {
  event.preventDefault();
  (expedition.hidden ? app.main : expeditionTitle).focus();
});
function soundUI() {
  const b = root.querySelector(".sound-button");
  b.innerHTML =
    icon(app.book.sound ? "volume" : "mute", 19) +
    "<span>소리 " +
    (app.book.sound ? "켜짐" : "꺼짐") +
    "</span>";
  b.setAttribute(
    "aria-label",
    app.book.sound ? "음성 안내 끄기" : "음성 안내 켜기",
  );
  b.setAttribute("aria-pressed", String(app.book.sound));
}
function go(route, params = {}, historyMode = "push") {
  if (route === "lab-research" && !researchUnlocked(app.book.sessions.adultStars)) {
    route = "lab-adult";
    if (historyMode === "none") historyMode = "replace";
  }
  const id = Number(params.id);
  const m = missionById(id);
  if (route === "mission" && (!m || id > app.book.complete.length + 1)) {
    if (app.route !== "home") go("home", {}, historyMode);
    if (m) lockedPreview(app, m);
    return;
  }
  const path =
    route === "start"
      ? location.pathname + location.search
      : route === "mission"
        ? "#mission/" + id
        : route === "tutorial" && params.mission
          ? "#tutorial/" + Number(params.mission)
          : route === "history" && params.recordId
            ? "#history/" + encodeURIComponent(params.recordId) + (params.impact ? "/impact" : "")
            : "#" + route;
  if (historyMode === "replace") history.replaceState({}, "", path);
  else if (historyMode === "push" && location.href !== new URL(path, location.href).href)
    history.pushState({}, "", path);
  app.closeDialog?.();
  unmountScreen();
  app.active?.destroy?.();
  app.active = null;
  stopVoice();
  app.route = route;
  const atStart = route === "start";
  expedition.hidden = !atStart;
  root.hidden = atStart;
  document.querySelector(".skiplink").href = atStart ? "#expedition-title" : "#main";
  if (atStart) {
    unmountScreen = () => {};
    app.main.textContent = "";
    document.title = startTitle;
    if (historyMode !== "replace") expeditionTitle.focus({ preventScroll: true });
    return;
  }
  app.main.className =
    "shell " + (route === "home" ? "home-page" : "activity-page");
  if (route === "home") showHome(app);
  else if (route === "tutorial") app.active = showTutorial(app, params);
  else if (route === "mission")
    app.active = id === 5 ? showVoyage(app, "mission") : showGuided(app, m);
  else if (route === "lab" || route === "lab-adult" || route === "lab-research")
    app.active = showWorld(app, route !== "lab", route === "lab-research");
  else if (route === "column") app.active = showLab(app, false);
  else if (route === "history") app.active = showArchive(app, params);
  else if (route === "experiment" || route === "observatory") app.active = showVoyage(app, route === "observatory" ? "observed" : "mine");
  else if (route === "notebook") app.active = showNotebook(app);
  unmountScreen=mountScreen(app.main,route,params);
  root.querySelectorAll("nav button").forEach((b) => {
    const v = route === "mission" || route === "tutorial" ? "home" : route.startsWith("lab-") ? "lab" : route;
    if (b.dataset.action === v) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  document.title =
    ({
      home: "탐험 기지",
      tutorial: "모리와 몽실의 이야기",
      mission: m?.title,
      lab: "세계 태풍 실험실", "lab-adult": "어른 모드 · 세계 태풍 실험실", "lab-research": "자유 연구실", history: "실제 태풍", observatory: "북서태평양 관측", experiment: "내 태풍 비교 실험", column: "두 바다 비교",
      notebook: "관찰 일지",
    }[route] || "탐험 기지") + " · 태풍아 불어라!";
  if (params.focusMissions) {

    app.main.querySelector(".mission-card:not([hidden])")?.focus({ preventScroll: true });
  } else {
    window.scrollTo(0, 0);
    if (historyMode !== "replace")
      app.main.querySelector("h1")?.focus({ preventScroll: true });
  }
}
function locationRoute(initial = false) {
  const [slug, raw, detail] = location.hash.slice(1).split("/");
  if (!slug || slug === "start") {
    go("start", {}, "none");
    return;
  }
  const r = ["home", "tutorial", "mission", "lab", "lab-adult", "lab-research", "notebook", "history", "observatory", "column", "experiment"].includes(slug)
    ? slug
    : "home";
  go(
    r,
    r === "mission"
      ? { id: Number(raw) }
      : r === "tutorial" && raw
        ? { mission: Number(raw) }
        : r === "history" && /^[a-z0-9-]+$/i.test(raw || "")
          ? { recordId: raw, impact: detail === "impact" }
          : {},
    initial ? "replace" : "none",
  );
}
function credits() {
  dialog(
    app,
    "만든 사람들 · 자료",
    `<p>원작 <b>Typhoon Lab</b>은 TypoStudio가 만들었습니다. 교육판은 발생·강도 계산을 가져와 한 해역에서 실험하도록 구성하고, 위도 보정과 한국어 단계, 이야기와 관찰 그림을 추가했습니다.</p><p><a href="https://github.com/TypoStudio/typhoon-lab" target="_blank" rel="noopener">Typhoon Lab 원작</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ko" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a> · <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth 해안선</a></p><p>우리나라에서는 중심 부근 최대풍속(10분 평균)이 17 m/s 이상인 열대저기압을 태풍이라고 불러요. 이야기와 실험실의 바람은 교육 모형으로 계산해요. 실제 태풍 관측소에서는 기상기관의 기록과 지역 피해 사례를 볼 수 있어요. <a href="https://www.weather.go.kr/w/hazard/typhoon/info.do" target="_blank" rel="noopener">기상청 태풍 설명</a> · <a href="https://oceanservice.noaa.gov/facts/how-hurricanes-form.html" target="_blank" rel="noopener">NOAA 발생 원리</a></p><div class="download-links"><a href="./tts/">목소리 작업실</a><a href="./downloads/TUTORIAL_STORYBOARD_KO.md" download>튜토리얼 대본·미션 설계</a><a href="./downloads/ASSET_PRODUCTION_KO.md" download>에셋 제작 목록</a><a href="./downloads/typhoon-lab-edu-v0.1.zip" download>GitHub용 소스 ZIP</a></div>`,
  );
}
root.addEventListener("click", (e) => {
  const b = e.target.closest("[data-action]");
  if (!b || b.disabled) return;
  const a = b.dataset.action;
  if (a === "voice-settings") { openVoiceSettings(app); return; }
  if (a === "toggle-sound") {
    app.book.sound = !app.book.sound;
    saveBook(app.book);
    soundUI();
    if (!app.book.sound) stopVoice();
    else app.active?.onSound?.();
    return;
  }
  if (a === "credits") {
    credits();
    return;
  }
  if (["start", "home", "lab", "lab-adult", "lab-research", "tutorial", "notebook", "history", "observatory", "column", "experiment"].includes(a)) {
    if (!b.classList.contains("world-mode") || app.route !== a) go(a);
    return;
  }
  if (a.startsWith("mission-")) {
    go("mission", { id: Number(a.slice(8)) });
    return;
  }
  app.active?.action?.(a, b);
});
window.addEventListener("popstate", () => locationRoute());
soundUI();
locationRoute(true);
