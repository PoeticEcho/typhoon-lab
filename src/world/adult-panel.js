import { btn, dialog, escapeHTML, icon } from "../ui/dom.js";
import { challenges, challengeCount, researchUnlocked } from "./challenges.js";
import { pagerButtons } from "./screen.js";
import { coordinate, toolInfo } from "./tools.js";

const tray = [
  ["formation", "warm", "moisture", "low-shear", "pair"],
  ["cool", "dry", "high-shear", "cold-air", "downdraft"],
  ["low", "high", "updraft", "unstable-air", "inspect"],
];
const shortLabels = { formation: "태풍 씨앗", "low-shear": "약한 시어", "high-shear": "강한 시어", cool: "찬 바다", inspect: "지점 관측", "unstable-air": "불안정 공기" };
const groups = ["발달", "약화", "기압·관측"];

export function adultControls(container) {
  let group = 0;
  container.innerHTML = '<div class="adult-tool-groups" role="group" aria-label="기상 도구 종류">' +
    groups.map((title, i) => btn(title, "adult-tools-" + i, { kind: "adult-tab" })).join("") +
    '</div><div class="weather-tray adult-weather-tray" aria-label="지도에 놓을 기상 도구"></div>';
  const tiles = container.querySelector(".weather-tray");
  function select(index) {
    group = index;
    container.querySelectorAll(".adult-tab").forEach((button, i) => button.setAttribute("aria-pressed", String(i === group)));
    tiles.innerHTML = tray[group].map(id => {
      const tool = toolInfo[id];
      const label = shortLabels[id] || tool?.label || "두 씨앗";
      return btn('<span>' + label + '</span>', "quick-" + id, {
        symbol: tool?.icon || "copy",
        kind: group === 0 ? "plus" : group === 1 ? "minus" : "tool-tile",
        attrs: 'aria-pressed="false"',
      });
    }).join("");
  }
  select(group);
  return { select };
}

export function challengeInfo(app, earned, select, item) {
  dialog(app, item.title, '<p>' + item.goal + '</p><p>' + item.hint + '</p>' +
    '<p>' + escapeHTML(earned[item.id] || item.insight) + '</p>' +
    '<div class="dialog-actions">' + btn("도전 목록", "all-challenges") +
    btn(item.action, "focus-challenge", { kind: "primary", symbol: item.icon }) + '</div>',
    (action, button, close) => {
      close();
      if (action === "all-challenges") challengeDialog(app, earned, select, challenges.indexOf(item) >= 3 ? 1 : 0);
      else if (action === "focus-challenge") select(item.id);
    });
}

function medalRow(item, earned, compact) {
  const done = Boolean(earned[item.id]);
  return btn('<span class="challenge-medal" aria-hidden="true">' + (done ? "★" : "☆") +
    '</span><span><strong>' + item.title + '</strong>' +
    (compact ? "" : '<small>' + escapeHTML(earned[item.id] || item.goal) + '</small>') + '</span>',
    (compact ? "adult-card-" : "challenge-info-") + item.id,
    { kind: "choice adult-challenge-card" + (done ? " is-earned" : ""),
      attrs: compact ? 'aria-label="' + item.title + (done ? " · 별 획득" : " · 미완료") + '"' : "" });
}

function stars(total) {
  return '<span aria-hidden="true">' + "★".repeat(total) + "☆".repeat(5 - total) +
    '</span><strong>획득한 별 ' + total + ' / 5</strong>';
}

export function challengeDialog(app, earned, select, page = 0) {
  const host = dialog(app, "어른 모드 · 별 5개 도전", '<p class="adult-stars"></p><p class="research-goal"></p><div class="adult-challenge-rows"></div><div class="adult-challenge-pages"></div>', (action, button, close) => {
    if (action === "challenge-page-prev" || action === "challenge-page-next") {
      page = action.endsWith("next") ? 1 : 0;
      paint();
      return;
    }
    const item = challenges.find(entry => action === "challenge-info-" + entry.id);
    if (item) { close(); challengeInfo(app, earned, select, item); }
  });
  const total = challengeCount(earned);
  host.querySelector(".adult-stars").innerHTML = stars(total);
  host.querySelector(".research-goal").textContent = total === 5 ? "별 다섯 개를 모두 모았어요!" :
    total >= 3 ? "자유 연구실이 열렸어요. 남은 별도 계속 모을 수 있어요." : "별 3개를 모으면 자유 연구실이 열려요.";
  function paint() {
    host.querySelector(".adult-challenge-rows").innerHTML = challenges.slice(page * 3, page * 3 + 3)
      .map(item => medalRow(item, earned, false)).join("");
    host.querySelector(".adult-challenge-pages").innerHTML =
      pagerButtons("challenge-page", page, 2) + btn("실험실로", "modal-close", { kind: "primary", symbol: "globe" });
  }
  paint();
}

export function tabletConsole(section, research) {
  const pane = document.createElement("aside");
  pane.className = "adult-console";
  pane.setAttribute("aria-label", "태풍 실험 관측대");
  pane.innerHTML = '<div class="console-missions"><h2>도전 미션</h2><p class="adult-stars"></p>' +
    '<div class="console-mission-list"></div><div class="console-research"></div></div>' +
    '<div class="console-observations"><div class="console-observation-title"><h2>지점 관측</h2><span>모형값</span></div><div data-console-meters></div></div>';
  section.append(pane);
  const updateMeters = observationCards(pane.querySelector("[data-console-meters]"));
  let signature;
  return {
    updateMeters,
    update(earned) {
      const next = challenges.map(item => Boolean(earned[item.id])).join("/");
      if (next === signature) return;
      signature = next;
      const total = challengeCount(earned);
      pane.querySelector(".adult-stars").innerHTML = stars(total);
      pane.querySelector(".console-mission-list").innerHTML = challenges.map(item => medalRow(item, earned, true)).join("");
      const unlock = pane.querySelector(".console-research");
      const remaining = Math.max(0, 3 - total);
      unlock.innerHTML = research
        ? btn("도전 바다로", "lab-adult", { symbol: "compass", kind: "world-mode" })
        : btn("자유 연구실", "adult-research", { symbol: remaining ? "lock" : "compass", kind: remaining ? "soft" : "primary" });
      if (remaining) unlock.insertAdjacentHTML("beforeend", '<small>열기까지 별 ' + remaining + '개</small>');
      else if (total === 5) unlock.insertAdjacentHTML("beforeend", '<small>별 5개 달성</small>');
    },
  };
}

export function observationCards(container) {
  const fields = [
    ["수온", "°C", "temp", 1], ["습도", "%", "humidity", 0], ["풍속", "m/s", "wind", 1],
    ["강수", "mm/h", "rain", 1], ["해면기압", "hPa", "pressure", 0], ["시어", "m/s", "shear", 1],
  ];
  container.innerHTML = '<dl class="adult-meters" aria-label="선택 지점 모형 관측값">' + fields.map(([label, unit, key]) =>
    '<div><dt>' + label + '</dt><dd data-meter="' + key + '">—</dd><small>' + unit + '</small></div>').join("") + '</dl>';
  const meters = fields.map(([label, unit, key, digits]) => [container.querySelector('[data-meter="' + key + '"]'), key, digits]);
  return (reading, point) => {
    for (const [out, key, digits] of meters) {
      const value = reading?.[key];
      const next = key === "temp" && reading?.land ? "육지" : Number.isFinite(value) ? value.toFixed(digits) : "—";
      if (out.textContent !== next) out.textContent = next;
    }
    container.querySelector("dl").setAttribute("aria-label", coordinate(point.lon, point.lat) + " 지점 모형 관측값");
  };
}

export function modeSwitch(adult) {
  return '<div class="world-modes" role="group" aria-label="실험실 모드">' +
    btn("키즈 모드", "lab", { kind: "world-mode", attrs: 'aria-pressed="' + !adult + '"' }) +
    btn("어른 모드", "lab-adult", { kind: "world-mode", attrs: 'aria-pressed="' + adult + '"' }) + '</div>';
}

export function challengeBadge(button, earned) {
  const total = challengeCount(earned);
  const name = "도전 " + total + "/5";
  if (button.lastElementChild?.textContent === name) return;
  button.innerHTML = icon("spark", 18) + '<span>' + name + '</span>';
  button.setAttribute("aria-label", "도전 미션 · 획득한 별 " + total + " / 5");
}

export function researchBadge(button, earned) {
  const unlocked = researchUnlocked(earned);
  if (button.dataset.unlocked === String(unlocked)) return;
  button.dataset.unlocked = String(unlocked);
  button.innerHTML = icon(unlocked ? "compass" : "lock", 16) + "<span>연구실</span>";
  button.setAttribute("aria-label", unlocked ? "자유 연구실" : "자유 연구실 · 별 3개 필요");
}
