import { drawScene } from "../visual/scene.js";
import { observable } from "../core/simulation.js";
import { icon } from "./dom.js";

// The two answer pictures use the actual saved frames, at the same model time.
export function addObservationPictures(group, frames, view, key) {
  const buttons = group.querySelectorAll("button");
  frames.forEach((frame, index) => {
    const button = buttons[index];
    if (!button) return;
    const canvas = document.createElement("canvas");
    canvas.className = "observation-thumb";
    canvas.setAttribute("aria-hidden", "true");
    button.querySelector("svg")?.remove();
    button.prepend(canvas);
    if (key) {
      const labels = {temp:"증발", humidity:"구름 양", lat:"바람 모임", shear:"중심 어긋남"};
      const value = Math.round(observable(frame, key) * 10);
      const reading = document.createElement("span");
      reading.className = "observation-scale";
      reading.innerHTML = '<span>' + labels[key] + ' ' + value + '/10</span><i aria-hidden="true"></i>';
      reading.style.setProperty("--reading", (value * 10) + "%");
      reading.title = "교육 모형의 상대 눈금";
      reading.setAttribute("aria-label", labels[key] + ", 모형 눈금 열 칸 중 " + value + "칸");
      button.append(reading);
    }
    drawScene(canvas, frame, {
      view,
      focusKey: key,
      // The mobile controls pane can be hidden when these stills are drawn.
      width: 164,
      height: 96,
      time: frame.hour / 5,
      reduced: true,
      compact: true,
      labels: false,
    });
  });
}

export function shearSymbol(strong) {
  return (
    '<span class="shear-symbol" aria-hidden="true"><i class="' +
    (strong ? "long" : "") +
    '"></i><i></i></span>'
  );
}

export function compareTabs() {
  return (
    '<div class="compare-tabs" role="group" aria-label="크게 볼 실험">' +
    ["A", "B"]
      .map(
        (name, i) =>
          '<button class="btn tab" data-action="pair-' +
          i +
          '" aria-pressed="' +
          (i === 0) +
          '">' +
          icon("layers", 16) +
          " 실험 " +
          name +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}

export function selectPane(group, index) {
  group.dataset.pane = String(index);
  group
    .querySelectorAll('[data-action^="pair-"]')
    .forEach((button, i) =>
      button.setAttribute("aria-pressed", String(index === i)),
    );
}
