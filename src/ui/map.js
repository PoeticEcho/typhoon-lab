import { bounds, coordinates, isLand, seas } from "../core/ocean.js";
import { coast } from "../content/coast.js";
import { btn, dialog, icon } from "./dom.js";
export function chooseSea(app, env, select, { canPlaceSeed = false } = {}) {
  const W = 600,
    H = 300;
  const x = (v) => ((v - bounds.west) / (bounds.east - bounds.west)) * W,
    y = (v) => ((bounds.north - v) / (bounds.north - bounds.south)) * H;
  const paths = coast
    .map(
      (r) =>
        "M" +
        r.map(([a, b]) => x(a).toFixed(1) + " " + y(b).toFixed(1)).join("L") +
        "Z",
    )
    .join("");
  let loc = { lat: env.lat, lon: env.lon },
    warn = "";
  const drawing = `<svg class="sea-map" role="img" aria-label="북서태평양 지도. 지도 아래 버튼으로도 바다를 고를 수 있어요." viewBox="0 0 600 300" preserveAspectRatio="none">
  <rect width="600" height="300" fill="#94d5d2"/><g stroke="#c9e7dd" stroke-width="1">${[125, 135, 145, 155].map((v) => '<path d="M' + x(v) + ' 0v300"/>').join("")}${[0, 10, 20].map((v) => '<path d="M0 ' + y(v) + 'h600"/>').join("")}</g>
  <path d="${paths}" fill="#e9d8a1" stroke="#629694" stroke-width="1"/><path d="M0 ${y(0)}h600" stroke="#347b80" stroke-dasharray="5 5"/><g font-size="14" font-weight="600" fill="#25555c"><text x="12" y="${y(0) - 5}">적도</text><text x="305" y="99">북서태평양</text><text x="25" y="75">필리핀해</text></g><g class="maker"><circle r="12" fill="none" stroke="#fff7d5" stroke-width="4"/><circle r="7" fill="#d55338" stroke="#613c31" stroke-width="1.5"/></g></svg>`;
  const d = dialog(
    app,
    "씨앗을 놓을 바다",
    drawing +
      '<div class="map-shortcuts">' +
      seas.map((s, i) => btn(s.name, "sea-" + i, { symbol: "map" })).join("") +
      '</div><p class="map-output" aria-live="polite"></p><div class="dialog-actions">' +
      (canPlaceSeed
        ? btn("여기에 씨앗 놓기", "sea-seed", { symbol: "storm" })
        : "") +
      btn("이 바다 선택", "sea-pick", { kind: "primary", symbol: "check" }) +
      "</div>",
    (a, b, close) => {
      if (a === "sea-pick" || a === "sea-seed") {
        if (!warn) {
          close();
          select(loc, a === "sea-seed");
        }
        return;
      }
      if (a.startsWith("sea-")) {
        const p = seas[Number(a.slice(4))];
        if (p) set(p.lat, p.lon);
      }
    },
  );
  const svg = d.querySelector(".sea-map");
  function set(lat, lon) {
    loc = { lat: Number(lat.toFixed(1)), lon: Number(lon.toFixed(1)) };
    warn = isLand(loc.lon, loc.lat)
      ? "여기는 육지야. 물빛 바다를 골라 줘."
      : "";
    svg
      .querySelector(".maker")
      .setAttribute(
        "transform",
        "translate(" + x(loc.lon) + " " + y(loc.lat) + ")",
      );
    d.querySelector(".map-output").textContent =
      warn || coordinates(loc.lat, loc.lon);
    d.querySelectorAll(
      '[data-action="sea-pick"],[data-action="sea-seed"]',
    ).forEach((b) => (b.disabled = !!warn));
  }
  svg.addEventListener("pointerup", (e) => {
    const r = svg.getBoundingClientRect();
    set(
      bounds.north -
        ((e.clientY - r.top) / r.height) * (bounds.north - bounds.south),
      bounds.west +
        ((e.clientX - r.left) / r.width) * (bounds.east - bounds.west),
    );
  });
  set(env.lat, env.lon);
}
