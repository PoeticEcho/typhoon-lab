import { missions } from "../content/missions.js";
import { MODEL_VERSION, stageLabel, windText } from "../core/simulation.js";
import { art, btn, escapeHTML, icon, panelHead } from "./dom.js";
import { openComparison } from "./records.js";
export function showNotebook(app) {
  const list = app.book.entries;
  app.main.innerHTML =
    panelHead(
      "모리의 관측소",
      "관찰 일지",
      "내가 바꾼 조건과 바다에서 발견한 변화를 모아 봐요.",
    ) +
    `<div class="stamp-shelf">${missions.map((m) => '<div class="stamp ' + (app.book.complete.includes(m.id) ? "earned" : "") + '">' + icon(app.book.complete.includes(m.id) ? "badge" : m.icon, 25) + "<span>미션 " + m.id + "</span></div>").join("")}</div>` +
    (list.length
      ? '<div class="entry-list">' +
        list
          .map(
            (e, i) =>
              `<button data-action="entry-${i}" class="entry"><img src="${art(e.key.startsWith("m") ? "mission-" + e.key.slice(1) : "notebook")}" alt=""><span><small>${e.key === "lab" ? "자유 실험" : "미션 기록"} · 모형 ${e.hour}시간</small><strong>${escapeHTML(e.title)}</strong><span>${escapeHTML(e.finding)}</span></span><i>${icon("book")}</i></button>`,
          )
          .join("") +
        "</div>"
      : `<div class="empty-note"><img src="${art("notebook")}" alt="관찰을 기다리는 빈 수첩"><h2>첫 관찰을 기다리고 있어요</h2><p>두 실험에서 달라진 모습을 찾으면 이곳에 남아요.</p>${btn("첫 미션 시작", "mission-1", { kind: "primary", symbol: "compass" })}</div>`);
  return {
    action(a) {
      if (!a.startsWith("entry-")) return;
      const e = list[Number(a.slice(6))];
      if (e?.version === MODEL_VERSION) openComparison(app, e);
      else if (e) app.message("이전 모형의 기록", escapeHTML(e.finding));
    },
  };
}
