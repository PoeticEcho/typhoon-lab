import { compareTabs, selectPane } from "./picture-choice.js";
import { framesFor } from "../core/clock.js";
import {
  hourTick,
  describeScene,
  modelTime,
  observationText,
  simulate,
} from "../core/simulation.js";
import { drawScene } from "../visual/scene.js";
import { btn, escapeHTML, icon, reduced, viewSwitch } from "./dom.js";
export function createViewer(
  root,
  { onHour = () => {}, onEnd = () => {} } = {},
) {
  let runs = [],
    names = [],
    paneValues = [],
    fixedView = false,
    hour = 0,
    limit = 12,
    view = "side",
    focusKey,
    speed = 1,
    playbackSpeed = 1,
    playing = false,
    disposed = false;
  let raf = 0,
    prev = 0,
    lastPaint = 0,
    lastTick = -1,
    token = 0,
    current = [],
    animation = 0;
  root.innerHTML = `<div class="viewer-top"><span class="chapter">관찰 창</span><span class="view-holder"></span></div><div class="compare-holder"></div><div class="view-panes"></div>
  <div class="timeline"><label><span>모형 시간</span><output aria-live="off"></output></label><input type="range" aria-label="관찰할 모형 시간" min="0" step=".25"></div>
  <div class="player-buttons">${btn("시간 흘리기", "vp-play", { kind: "primary", symbol: "play" })}${btn("4시간 진행", "vp-step", { symbol: "clock" })}${btn("처음 시각", "vp-zero", { kind: "text-btn", symbol: "restart" })}<button class="speed" type="button" data-action="vp-speed">속도 1×</button></div>`;
  const $ = (s) => root.querySelector(s);
  const slider = $("input");
  const outlet = $("output");
  function paint() {
    if (disposed || document.hidden) return;
    root.querySelectorAll("canvas").forEach((c, i) => {
      const f = current[i];
      if (!f) return;
      if (c.clientWidth && c.clientHeight) drawScene(c, f, {
        view,
        focusKey,
        time: animation,
        reduced: reduced(),
        labels: true,
        compact: runs.length > 1,
      });
      const text = focusKey && f.stage === "quiet" && f.hour === limit
        ? "마지막 장면"
        : observationText(f);
      const p = c.parentNode.querySelector(".pane-reading");
      if (p.textContent !== text) p.textContent = text;
      const label =
        (view === "side" ? "옆보기" : "위보기") +
        " · " +
        text +
        " · 바다 " +
        f.temp.toFixed(0) +
        "도, 물기 " +
        f.humidity.toFixed(0) +
        "%, 위아래 바람 차이 " +
        f.shear.toFixed(0) +
        " m/s · " +
        describeScene(f, view) +
        (focusKey === "lat" ? " · " + (f.lat ? "북위 " + f.lat + "도, 적도보다 북쪽" : "적도 0도") : "");
      if (c.getAttribute("aria-label") !== label)
        c.setAttribute("aria-label", label);
    });
  }
  function read(force = false) {
    if (!runs.length) return;
    const tick = hourTick(hour);
    if (!force && tick === lastTick) return;
    lastTick = tick;
    slider.value = String(tick / 4);
    slider.setAttribute("aria-valuetext", modelTime(tick / 4));
    outlet.value = modelTime(tick / 4) + " / " + modelTime(limit);
    const id = ++token;
    framesFor(runs.map((run) => ({ run, hour: tick / 4 }))).then((list) => {
      if (!disposed && id === token) {
        current = list;
        if (!playing || reduced()) paint();
      }
    });
    onHour(tick / 4);
  }
  function button() {
    const b = $('[data-action="vp-play"]');
    b.innerHTML =
      icon(playing ? "pause" : "play") +
      (playing ? "잠깐 멈춤" : "시간 흘리기");
  }
  function playToEnd(modelHoursPerSecond) {
    if (hour >= limit) seek(0, {notify:false});
    playbackSpeed = modelHoursPerSecond;
    playing = true;
    if(!raf) raf = requestAnimationFrame(loop);
    prev = 0;
    button();
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    raf = 0;
    button();
  }
  function seek(n, { notify = true } = {}) {
    const old = hour;
    hour = Math.max(0, Math.min(limit, n));
    read(true);
    if (hour >= limit) {
      pause();
      if (notify && old < limit) onEnd();
    }
  }
  function loop(now) {
    raf = 0;
    if (disposed || !playing) return;
    const dt = prev ? Math.min(0.3, (now - prev) / 1000) : 0;
    prev = now;
    if (playing && !document.hidden) {
      animation += dt;
      const old = hour;
      hour = Math.min(limit, hour + dt * playbackSpeed);
      read();
      if (old < limit && hour >= limit) {
        pause();
        onEnd();
      }
    }
    if (!reduced() && now - lastPaint >= 32) {
      paint();
      lastPaint = now;
    }
    if (playing && !raf) raf = requestAnimationFrame(loop);
  }
  function changeView(v) {
    view = v;
    $(".view-holder").innerHTML = fixedView ? "" : viewSwitch(v);
    paint();
  }
  function setup(cfg) {
    token++;
    runs = cfg.runs;
    focusKey = cfg.focusKey;
    paneValues = cfg.paneValues || [];
    fixedView = Boolean(cfg.fixedView);
    names = cfg.names || runs.map((_, i) => (i ? "실험 B" : "실험 A"));
    limit = cfg.limit;
    hour = Math.max(0, Math.min(limit, cfg.hour || 0));
    slider.max = String(limit);
    lastTick = -1;
    playing = false;
    prev = 0;
    $(".compare-holder").innerHTML = runs.length > 1 ? compareTabs() : "";
    selectPane(root, 0);
    $(".view-panes").className =
      "view-panes" + (runs.length > 1 ? " dual" : "");
    $(".view-panes").innerHTML = runs
      .map(
        (_, i) =>
          `<figure class="observed"><div class="pane-title"><strong>${escapeHTML(names[i])}</strong>${paneValues[i] ? '<span class="pane-value">' + escapeHTML(paneValues[i]) + '</span>' : ""}<span class="pane-reading"></span></div><canvas role="img"></canvas></figure>`,
      )
      .join("");
    current = runs.map((run) => simulate(run, hour));
    changeView(cfg.view || view);
    button();
    read(true);
  }
  function updateRuns(list) {
    runs = list;
    lastTick = -1;
    current = runs.map((run) => simulate(run, hour));
    read(true);
    paint();
  }
  function action(a) {
    if (a === "pair-0" || a === "pair-1") {
      selectPane(root, Number(a.slice(-1)));
      paint();
      return true;
    }
    if (a === "view-side" || a === "view-top") {
      changeView(a.slice(5));
      return true;
    }
    if (a === "vp-play") {
      if (playing) pause();
      else playToEnd(speed);
      return true;
    }
    if (a === "vp-step") {
      pause();
      seek(Math.min(limit, Math.floor(hour) + 4));
      return true;
    }
    if (a === "vp-zero") {
      pause();
      seek(0);
      return true;
    }
    if (a === "vp-speed") {
      speed = speed === 1 ? 4 : 1;
      if (playing) playbackSpeed = speed;
      $('[data-action="vp-speed"]').textContent = "속도 " + speed + "×";
      return true;
    }
    return false;
  }
  slider.addEventListener("input", () => {
    pause();
    seek(Number(slider.value));
  });
  const hidden = () => {
    if (document.hidden) pause(); else paint();
  };
  document.addEventListener("visibilitychange", hidden);
  const observer =
    typeof ResizeObserver === "function" ? new ResizeObserver(paint) : null;
  observer?.observe(root);
  observer?.observe($(".view-panes"));
  return {
    setup,
    action,
    updateRuns,
    seek,
    pause,
    playToEnd,
    get hour() {
      return hourTick(hour) / 4;
    },
    get view() {
      return view;
    },
    get playing() {
      return playing;
    },
    destroy() {
      disposed = true;
      token++;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      document.removeEventListener("visibilitychange", hidden);
    },
  };
}
