import { addObservationPictures } from "./picture-choice.js";
import { comparisonFields, evidence } from "../core/findings.js";
import { environmentAt, forkChange, modelTime, simulate } from "../core/simulation.js";
import { btn, dialog, escapeHTML, icon } from "./dom.js";
import { talk } from "../core/voice.js";

export function chooseFork(app, run, currentHour, callback) {
  let key = "shear",
    time = 0;
  const end = Math.max(24, Math.ceil(currentHour));
  const d = dialog(
    app,
    "한 가지 바꿔 비교하기",
    `<p>실험 A는 보관하고, 실험 B에서 한 조건만 바꿔 봐.</p>
    <div class="fork-keys">${Object.entries(comparisonFields)
      .map(([k, v]) =>
        btn(v.label, "pick-" + k, { kind: "choice", symbol: v.icon }),
      )
      .join("")}</div>
    <label class="slider-label fork-value"><span></span><output></output><input type="range"></label>
    <label class="slider-label">바꾸기 시작할 모형 시각 <output class="fork-time"></output><input data-time aria-label="바꾸기 시작할 모형 시각" type="range" min="0" max="${Math.max(0, end - 4)}" step="1" value="0"></label>
    <p class="fork-note" aria-live="polite"></p><div class="dialog-actions">${btn("두 실험 열기", "commit-fork", { kind: "primary", symbol: "copy" })}</div>`,
    (a, b, close) => {
      if (a.startsWith("pick-")) {
        key = a.slice(5);
        configure();
        return;
      }
      if (a === "commit-fork") {
        const val = typed();
        if (val === environmentAt(run, time)[key]) return;
        const second = forkChange(run, time, { [key]: val });
        close();
        callback({
          a: run,
          b: second,
          key,
          forkHour: time,
          hour: 0,
          limit: end,
        });
      }
    },
  );
  const range = d.querySelector(".fork-value input"),
    other = d.querySelector("[data-time]");
  function typed() {
    return key === "seeded" ? Number(range.value) === 1 : Number(range.value);
  }
  function readable(value) {
    return key === "seeded"
      ? value
        ? "씨앗 있음"
        : "씨앗 없음"
      : Number(value) + comparisonFields[key].unit;
  }
  function note() {
    const val = typed(),
      old = environmentAt(run, time)[key];
    d.querySelector(".fork-value output").value = readable(val);
    range.setAttribute("aria-valuetext", readable(val));
    other.setAttribute("aria-valuetext", modelTime(time));
    d.querySelector(".fork-note").textContent =
      old === val
        ? "A와 다른 조건을 골라 봐."
        : "실험 A " + readable(old) + "　·　실험 B " + readable(val);
    d.querySelector('[data-action="commit-fork"]').disabled = old === val;
    d.querySelector(".fork-time").value = modelTime(time);
  }
  function configure() {
    const p = comparisonFields[key],
      old = environmentAt(run, time)[key];
    d.querySelectorAll(".fork-keys button").forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.action === "pick-" + key),
    );
    d.querySelector(".fork-value span").textContent = "실험 B의 " + p.label;
    range.setAttribute("aria-label", "실험 B의 " + p.label);
    range.min = p.min;
    range.max = p.max;
    range.step = p.step;
    const options = {
      temp: old >= 27 ? 24 : 29,
      humidity: old >= 65 ? 45 : 80,
      shear: old >= 10 ? 3 : 20,
      seeded: old ? 0 : 1,
    };
    range.value = options[key];
    note();
  }
  range.addEventListener("input", note);
  other.addEventListener("input", () => {
    time = Number(other.value);
    configure();
  });
  configure();
}
export function askFinding(app, pair, hour, mission, finished, view = "top") {
  const [a, b] = [pair.a, pair.b].map((run) => simulate(run, hour));
  const found = evidence(a, b);
  if (!found) {
    app.message(
      "조금 더 관찰해 볼까?",
      "두 장면이 아직 비슷해. 분기 시각을 지나도록 시간을 흘리거나 조건의 차이를 더 크게 해 봐.",
    );
    return;
  }
  if (mission && a.reached === null && b.reached === null) {
    app.message(
      "씨앗을 더 키워 보자",
      "아직 두 실험에서 태풍이 발생하기 전이야. 시간을 더 흘리거나 새 비교에서 바다와 바람을 바꿔 봐.",
    );
    return;
  }
  const alternate = pair.key === "shear" ? "temp" : "shear";
  const order =
    pair.key === "temp" || pair.key === "seeded"
      ? [alternate, pair.key]
      : [pair.key, alternate];
  let step = 0;
  const d = dialog(
    app,
    "내 발견 붙이기",
    '<h3 class="quiz-title"></h3><div class="quiz-options choices"></div><p class="feedback" role="status"></p>',
    (action, button, close) => {
      if (!action.startsWith("finding-")) return;
      const idx = Number(action.slice(-1));
      const ok = step ? idx === found.best : order[idx] === pair.key;
      if (!ok) {
        d.querySelector(".feedback").textContent = step
          ? "같은 시각의 두 장면과 바람계를 한 번 더 떠올려 봐."
          : "실험 B에서 네가 바꾼 손잡이를 떠올려 봐.";
        talk(d.querySelector(".feedback").textContent, app.book.sound);
        return;
      }
      if (!step) {
        step = 1;
        render();
        return;
      }
      close();
      finished(
        comparisonFields[pair.key].label +
          "를 바꾸자 실험 " +
          (found.best ? "B" : "A") +
          "에서 " +
          found.finding,
      );
    },
  );
  function render() {
    const title = step ? found.question : "실험 B에서 무엇을 바꿨을까?";
    d.querySelector("h3").textContent = title;
    d.querySelector(".quiz-options").innerHTML = (
      step ? ["실험 A", "실험 B"] : order.map((k) => comparisonFields[k].label)
    )
      .map((v, i) =>
        btn(v, "finding-" + i, {
          kind: "choice",
          symbol: step ? "book" : comparisonFields[order[i]].icon,
        }),
      )
      .join("");
    if (step)
      addObservationPictures(d.querySelector(".quiz-options"), [a, b], view);
    d.querySelector(".feedback").textContent = "";
    talk(title, app.book.sound, "몽실");
  }
  render();
}
