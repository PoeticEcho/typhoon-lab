import { compareTabs, selectPane } from "./picture-choice.js";
import {
  describeScene,
  modelTime,
  observationText,
  simulate,
} from "../core/simulation.js";
import { drawScene } from "../visual/scene.js";
import { art, btn, dialog, escapeHTML, icon, reduced } from "./dom.js";
export function openComparison(app, entry) {
  const max = Math.max(0.25, entry.hour);
  const view = entry.view || "side";
  const el = dialog(
    app,
    entry.title,
    `${compareTabs()}<div class="record-pair">${[entry.a, entry.b].map((_, i) => `<figure><figcaption>${i ? "실험 B" : "실험 A"} · ${escapeHTML((entry.names || [])[i] || "관찰")}</figcaption><canvas role="img" aria-label="${i ? "실험 B" : "실험 A"}의 모형 장면"></canvas><small data-read="${i}"></small></figure>`).join("")}</div><label class="slider-label">두 실험의 모형 시간 <output></output><input type="range" aria-label="두 실험의 모형 시간" min="0" max="${max}" step=".25" value="${max}"></label><p class="finding">${icon("notebook")} ${escapeHTML(entry.finding || "두 장면을 같은 시간에 살펴봐.")}</p>`,
  );
  const slider = el.querySelector("input");
  const draw = () => {
    if (!el.isConnected) return;
    const h = Number(slider.value);
    el.querySelector("output").value = modelTime(h);
    slider.setAttribute("aria-valuetext", modelTime(h));
    [entry.a, entry.b].forEach((run, i) => {
      const f = simulate(run, h);
      const cv = el.querySelectorAll("canvas")[i];
      cv.setAttribute(
        "aria-label",
        (i ? "실험 B" : "실험 A") +
          " · " +
          observationText(f) +
          " · " +
          describeScene(f, view),
      );
      drawScene(cv, f, {
        view,
        time: h / 5,
        reduced: reduced(),
        compact: true,
        labels: false,
      });
      el.querySelector('[data-read="' + i + '"]').textContent =
        observationText(f);
    });
  };
  selectPane(el, 0);
  el.querySelector(".compare-tabs").addEventListener("click", (event) => {
    const button = event.target.closest('[data-action^="pair-"]');
    if (button) {
      selectPane(el, Number(button.dataset.action.slice(-1)));
      draw();
    }
  });
  slider.addEventListener("input", draw);
  requestAnimationFrame(draw);
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      if (!el.isConnected) {
        ro.disconnect();
        return;
      }
      draw();
    });
    ro.observe(el);
    el.addEventListener("close", () => ro.disconnect(), { once: true });
  }
}
