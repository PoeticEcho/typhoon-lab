import { missions } from "../content/missions.js";
import { art, btn, dialog, escapeHTML, icon } from "./dom.js";

export function showHome(app) {
  const next = Math.min(5, app.book.complete.length + 1);
  app.main.innerHTML = `<section class="hero" aria-label="모리의 탐험 이야기">
    <img class="hero-art" src="${art("weather-station")}" alt="주황색 관측 부이에서 망원경으로 바다를 보는 갈매기 모리" fetchpriority="high">
    <div class="hero-copy"><div class="hero-kicker"><i></i> 북서태평양 바다 관측소</div><h1 tabindex="-1">태풍은 어떻게<br>태어날까?</h1><p>모리와 몽실을 따라, 작은 구름이<br class="small-break"> 태풍이 되는 순간을 만나 봐요.</p>
    <div class="hero-buttons">${btn(app.book.complete.length === 5 ? "마지막 미션 다시 보기" : app.book.complete.length ? "미션 이어하기" : "미션 시작", "mission-" + next, { kind: "coral", symbol: "compass" })}${btn("이야기 보기", "tutorial", { kind: "paper", symbol: "play" })}</div></div>
    <span class="hero-caption">16° N &nbsp; 140° E</span></section>
    <section class="missions" id="missions"><div class="section-title"><div><span class="chapter">탐험 지도</span><h2>다섯 가지 관찰 미션</h2></div><div class="stamp-counter">${icon("badge")} 관찰 도장 <strong>${app.book.complete.length} / 5</strong></div></div>
    <div class="mission-pages" role="group" aria-label="미션 카드 페이지"><button type="button" data-cards-back aria-label="이전 미션 카드">‹</button><span class="cards-page" aria-live="polite"></span><button type="button" data-cards-next aria-label="다음 미션 카드">›</button></div><div class="mission-grid">${missions
      .map((m) => {
        const done = app.book.complete.includes(m.id);
        const locked = m.id > next;
        return `<button class="mission-card ${m.color}" data-action="mission-${m.id}" aria-label="미션 ${m.id}. ${m.title}. ${locked ? "잠금, 미리보기" : done ? "완료, 다시 하기" : "시작하기"}">
        <span class="mission-art"><img src="${art("mission-" + m.id)}" alt=""><span class="mission-tag">미션 0${m.id}</span><span class="corner-icon">${icon(done ? "check" : locked ? "lock" : "play", 16)}</span></span>
        <span class="card-copy"><strong>${m.title}</strong><small>${m.sub}</small></span></button>`;
      })
      .join("")}</div></section>
    <div class="home-destinations"><button class="lab-strip" data-action="lab"><span class="strip-icon">${icon("flask", 28)}</span><span><strong>자유 실험실</strong><small>세계 지도에 바다와 바람을 놓아 봐요.</small></span><span class="strip-enter">실험하러 가기</span></button><button class="lab-strip archive-strip" data-action="history"><span class="strip-icon">${icon("globe",28)}</span><span><strong>실제 태풍</strong><small>태풍이 지나간 길을 따라가요.</small></span><span class="strip-enter">기록 열기</span></button></div>`;
}
export function lockedPreview(app, m) {
  dialog(
    app,
    "미션 " + m.id + " · " + m.title,
    `<div class="preview-mission"><img src="${art("mission-" + m.id)}" alt=""><p>${escapeHTML(m.story)}</p></div><p>미션 ${m.id - 1}의 관찰 도장을 모으면 열려요. 이야기에서 이 미션의 힌트를 먼저 볼 수 있어요.</p><div class="dialog-actions">${btn("힌트 장면 보기", "preview-story", { symbol: "chat" })}${btn("열린 미션 시작", "start-open", { kind: "primary", symbol: "compass" })}</div>`,
    (a, b, close) => {
      close();
      if (a === "preview-story") app.go("tutorial", { mission: m.id });
      else app.go("mission", { id: Math.min(5, app.book.complete.length + 1) });
    },
  );
}
