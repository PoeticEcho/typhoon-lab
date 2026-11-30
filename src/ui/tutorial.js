import { tutorialScenes as scenes } from "../content/tutorial.js";
import { storyRun, storyFrame } from "../core/story.js";
import { modelTime, stageLabel, windText } from "../core/simulation.js";
import { saveBook } from "../core/storage.js";
import { stopVoice, talk, voiceBusy } from "../core/voice.js";
import { drawScene } from "../visual/scene.js";
import { art, btn, escapeHTML, icon, reduced } from "./dom.js";

export function showTutorial(app, params = {}) {
  let index = params.mission
    ? Math.max(
        0,
        scenes.findIndex((s) => s.mission === params.mission),
      )
    : 0;
  let elapsed = 0,
    playing = true,
    linePart = -1,
    run,
    timer = 0,
    raf = 0,
    stamp = 0,
    lastDraw = 0,
    answerTime = 0,
    answerOpen = false,
    done = false,
    held = 0;
  const lesson = () => scenes[index];
  app.main.innerHTML = `<div class="lesson-top"><span class="chapter">${icon("chat", 16)} 모리와 몽실의 이야기</span>${btn("건너뛰기", "skip-story", { kind: "text-btn" })}</div>
    <div class="story-heading"><h1 tabindex="-1"></h1><span class="story-count"></span></div>
    <div class="story-layout"><div class="observation"><div class="stage-head"><span class="stage-location"></span><strong class="stage-read"></strong></div><canvas class="story-canvas" role="img" aria-label="태풍이 자라는 바다 모형"></canvas><div class="stage-foot"><span class="story-env"></span><span>교육 모형</span></div></div>
    <aside class="dialogue-card"><div class="speaker"><img alt=""><strong></strong></div><button class="spoken" type="button" data-action="advance-dialogue" title="다음 대사"><span aria-live="polite"></span>${icon("next", 16)}</button><div class="story-hint"></div><button class="ask" data-action="story-question"></button><p class="question-answer" aria-live="polite" hidden></p></aside></div>
    <div class="story-controls"><div class="story-progress" role="progressbar" aria-label="이야기 진행률" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="story-toolbar"><div>${btn("이전", "previous-scene", { symbol: "back" })}${btn("잠깐 멈춤", "pause-story", { kind: "primary", symbol: "pause" })}${btn("다음", "next-scene", { symbol: "next" })}</div>${btn("다시 듣기", "read-story", { kind: "text-btn", symbol: "volume" })}</div></div>`;
  const $ = (sel) => app.main.querySelector(sel);
  function speakLine() {
    const s = lesson();
    talk(
      linePart ? s.reply : s.line,
      app.book.sound,
      linePart ? s.replySpeaker : s.speaker,
    );
  }
  function showSpeaker(who) {
    $(".dialogue-card").dataset.speaker = who === "모리" ? "mori" : "mongsil";
    $(".speaker img").src = art(who === "모리" ? "mori" : "mongsil");
    $(".speaker strong").textContent = who;
  }
  function line(n, voice = true) {
    linePart = n;
    const s = lesson();
    showSpeaker(n ? s.replySpeaker : s.speaker);
    $(".spoken span").textContent = n ? s.reply : s.line;
    if (voice && playing) speakLine();
  }
  function advanceDialogue() {
    if (linePart === 1) {
      go(index + 1);
      return;
    }
    stopVoice();
    elapsed = Math.max(elapsed, lesson().seconds * 0.48);
    held = 0;
    line(1);
    paint(performance.now());
  }
  function buttonState() {
    const b = $('[data-action="pause-story"]');
    if (b)
      b.innerHTML =
        icon(playing ? "pause" : "play") +
        (playing ? "잠깐 멈춤" : "이어서 보기");
  }
  function present() {
    const s = lesson();
    run = storyRun(s);
    elapsed = 0;
    held = 0;
    stamp = 0;
    answerOpen = false;
    answerTime = 0;
    $(".story-heading h1").textContent = s.title;
    $(".story-count").textContent = index + 1 + " / " + scenes.length + " 장면";
    $(".stage-location").innerHTML =
      icon(s.view === "side" ? "layers" : "map", 17) +
      (s.view === "side" ? "옆에서 본 바다" : "위에서 본 바다");
    $(".story-hint").innerHTML =
      icon("compass", 18) + "<span>" + escapeHTML(s.hint) + "</span>";
    $(".ask").innerHTML = icon("chat", 17) + " " + escapeHTML(s.question);
    $(".question-answer").hidden = true;
    $(".dialogue-card").classList.remove("answering");
    $('[data-action="previous-scene"]').disabled = index === 0;
    line(0);
    buttonState();
    paint(performance.now());
  }
  function paint(now) {
    if (done) return;
    const s = lesson(),
      f = storyFrame(s, run, elapsed);
    drawScene($(".story-canvas"), f, {
      view: s.view,
      time: timer,
      reduced: reduced(),
      labels: true,
    });
    $(".stage-read").textContent = stageLabel(f) + " · " + modelTime(f.hour);
    $(".story-env").textContent =
      "바다 " +
      Math.round(f.temp) +
      "°C　·　물기 " +
      Math.round(f.humidity) +
      "%" +
      (f.born === null ? "" : "　·　모형 바람 " + windText(f.wind) + " m/s");
    $(".story-canvas").setAttribute(
      "aria-label",
      s.title + " · " + stageLabel(f) + " · " + $(".story-env").textContent,
    );
    const pct =
      (100 * (index + Math.min(1, elapsed / s.seconds))) / scenes.length;
    $(".story-progress i").style.width = pct + "%";
    $(".story-progress").setAttribute("aria-valuenow", Math.round(pct));
    lastDraw = now;
  }
  function finish() {
    done = true;
    playing = false;
    stopVoice();
    app.book.tutorialSeen = true;
    saveBook(app.book);
    app.main.innerHTML = `<div class="story-end"><img src="${art("notebook")}" alt="빙글이의 관찰 수첩"><span class="chapter">열두 장면의 관찰 완료</span><h1 tabindex="-1">이제, 네가 관측소장이야!</h1><p>따뜻한 바다와 촉촉한 공기, 도는 씨앗과 작은 바람 차이.<br>어떤 조건을 먼저 바꿔 볼까?</p><div>${btn("미션 시작", "mission-" + Math.min(5, app.book.complete.length + 1), { kind: "coral", symbol: "compass" })}${btn("자유 실험실", "lab", { symbol: "flask" })}${btn("처음부터 다시 보기", "tutorial", { kind: "text-btn", symbol: "restart" })}</div></div>`;
    app.main.querySelector("h1")?.focus({ preventScroll: true });
  }
  function go(i) {
    stopVoice();
    if (i >= scenes.length) {
      finish();
      return;
    }
    index = Math.max(0, i);
    present();
  }
  function loop(now) {
    if (done) return;
    const dt = stamp ? Math.min(0.3, (now - stamp) / 1000) : 0;
    stamp = now;
    if (playing && !document.hidden) {
      if (answerOpen) {
        answerTime += dt;
        if (
          answerTime >= Math.max(6, lesson().answer.length * 0.29) &&
          (!voiceBusy() || answerTime > 28)
        ) {
          answerOpen = false;
          $(".question-answer").hidden = true;
          $(".dialogue-card").classList.remove("answering");
          line(linePart, false);
          held = 0;
        }
      } else {
        const s = lesson();
        const target = linePart === 0 ? s.seconds * 0.48 : s.seconds;
        if (elapsed + dt >= target && voiceBusy() && held < 8) {
          held += dt;
          elapsed = target - 0.001;
        } else {
          elapsed += dt;
          timer += dt;
          if (elapsed >= s.seconds) {
            go(index + 1);
          } else if (elapsed >= s.seconds * 0.48 && linePart === 0) {
            held = 0;
            line(1);
          }
        }
      }
    }
    if (!done && now - lastDraw >= (reduced() ? 180 : 42)) paint(now);
    if (!done) raf = requestAnimationFrame(loop);
  }
  function pause() {
    playing = false;
    stopVoice();
    buttonState();
  }
  function visibility() {
    if (document.hidden && !done) pause();
  }
  document.addEventListener("visibilitychange", visibility);
  present();
  raf = requestAnimationFrame(loop);
  return {
    action(a) {
      if (a === "skip-story") {
        app.go("home", { focusMissions: true });
      }
      if (a === "next-scene") go(index + 1);
      if (a === "advance-dialogue" && !answerOpen && !done) advanceDialogue();
      if (a === "previous-scene") go(index - 1);
      if (a === "pause-story") {
        if (playing) pause();
        else {
          playing = true;
          stamp = 0;
          buttonState();
          if (answerOpen) talk(lesson().answer, app.book.sound);
          else speakLine();
        }
      }
      if (a === "read-story") {
        if (answerOpen) talk(lesson().answer, app.book.sound);
        else speakLine();
      }
      if (a === "story-question") {
        answerOpen = true;
        answerTime = 0;
        $(".question-answer").textContent = lesson().answer;
        $(".question-answer").hidden = false;
        $(".dialogue-card").classList.add("answering");
        showSpeaker("모리");
        talk(lesson().answer, app.book.sound);
      }
    },
    pauseForSettings() {
      if (!playing || done) return;
      pause();
      return () => {
        if (done || document.hidden) return;
        playing = true;
        stamp = 0;
        buttonState();
        if (answerOpen) talk(lesson().answer, app.book.sound);
        else speakLine();
      };
    },
    onSound() {
      if (app.book.sound && !done) {
        if (answerOpen) talk(lesson().answer, true);
        else speakLine();
      }
    },
    destroy() {
      done = true;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", visibility);
      stopVoice();
    },
  };
}
