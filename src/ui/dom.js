import { fitDialog } from "./fixed-screen.js";
const glyphs = {
  storm:
    "M20 11a8 8 0 0 1-12 7M4 13a8 8 0 0 1 12-7M8 13a4 4 0 1 0 3-5M19 3l-3 3 4 2M5 21l3-3-4-2",
  compass: "M12 2a10 10 0 1 0 .01 0M16 8l-2.5 5.5L8 16l2.5-5.5L16 8z",
  book: "M4 4h6c1 0 2 1 2 2 0-1 1-2 2-2h6v15h-6c-1 0-2 1-2 1s-1-1-2-1H4zM12 6v14",
  flask: "M9 3h6m-5 0v6L4 19q-1 2 2 2h12q3 0 2-2l-6-10V3M7 15h10",
  volume: "M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6",
  play: "M8 4l12 8-12 8z",
  pause: "M8 5v14m8-14v14",
  back: "M14 5l-7 7 7 7",
  next: "M10 5l7 7-7 7",
  close: "m6 6 12 12M18 6 6 18",
  sun: "M12 7a5 5 0 1 0 .01 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19",
  cloud: "M6 18a4 4 0 1 1 0-8 6 6 0 0 1 11-2 5 5 0 1 1 1 10H6z",
  globe: "M12 2a10 10 0 1 0 .01 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20z",
  wind: "M2 8h12a3 3 0 1 0-3-3m-9 7h17a2.5 2.5 0 1 0-2.5-2.5M3 16h10a3 3 0 1 1-3 3",
  lock: "M6 10h12v10H6zM8 10V7a4 4 0 1 1 8 0v3",
  check: "m4 12 5 5L20 6",
  badge:
    "M12 2l3 2 4 1 .5 4 1.5 3-2 3-1 4-4 1-2 2-3-2-4-1-1-4-2-3 2-3 .5-4 4-1zM8 12l3 3 5-6",
  waves: "M2 8q3-4 6 0t6 0 6 0M2 14q3-4 6 0t6 0 6 0M3 20q3-4 6 0t6 0 6 0",
  drop: "M12 2c-2 5-7 9-7 13a7 7 0 0 0 14 0c0-4-5-8-7-13z",
  align: "M2 7h18m-3-3 3 3-3 3M2 16h15m-3-3 3 3-3 3",
  restart: "M4 10a8 8 0 1 1 1 8M4 4v6h6",
  info: "M12 2a10 10 0 1 0 .01 0M12 11v6m0-10v.2",
  map: "M2 5l6-2 8 2 6-2v16l-6 2-8-2-6 2zM8 3v16m8-14v16",
  chat: "M3 4h18v13H9l-5 4v-4H3zM7 9h10m-10 4h7",
  spark: "M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z",
  copy: "M8 8h12v13H8zM16 8V3H3v13h5",
  flag: "M5 22V3m0 1c4-3 8 3 14 0v9c-6 3-10-3-14 0",
  clock: "M12 2a10 10 0 1 0 .01 0M12 6v6l4 2",
  sunup: "M3 17h18m-14-1a5 5 0 0 1 10 0M12 3v4m-7 3 2 2m12-2-2 2",
  layers: "M2 9l10-6 10 6-10 5zM2 14l10 5 10-5",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  home: "M2 11l10-8 10 8M5 10v11h14V10M10 21v-6h4v6",
  notebook: "M6 3h14v18H6zM3 6h5m-5 5h5m-5 5h5m5-9h4m-4 4h4",
};
export function icon(name, size = 20) {
  return (
    '<svg aria-hidden="true" class="icon" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    (glyphs[name] || glyphs.info) +
    '"/></svg>'
  );
}
export function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
export const art = (name) => "./art/" + name + ".webp";
export function btn(
  label,
  action,
  { kind = "soft", symbol = "", attrs = "", disabled = false } = {},
) {
  return (
    '<button type="button" class="btn ' +
    kind +
    '" data-action="' +
    action +
    '" ' +
    attrs +
    (disabled ? " disabled" : "") +
    ">" +
    (symbol ? icon(symbol) : "") +
    label +
    "</button>"
  );
}
export const reduced = () =>
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
export function dialog(app, title, body, onAction, afterClose) {
  app.closeDialog?.();
  const el = document.createElement("dialog");
  el.className = "dialog";
  el.setAttribute("aria-labelledby", "sea-dialog-title");
  el.innerHTML =
    '<div class="dialog-head"><h2 id="sea-dialog-title">' +
    escapeHTML(title) +
    "</h2>" +
    btn("닫기", "modal-close", {
      kind: "iconbtn",
      symbol: "close",
      attrs: 'aria-label="닫기"',
    }) +
    "</div>" +
    body;
  document.body.append(el);
  const previous = document.activeElement;
  let stopPages = () => {};
  function close() {
    if (!el.isConnected) return;
    stopPages();
    el.close?.();
    el.remove();
    if (app.closeDialog === close) app.closeDialog = null;
    if (previous?.isConnected) previous.focus({ preventScroll: true });
    afterClose?.();
  }
  app.closeDialog = close;
  el.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-action]");
    if (b?.dataset.action === "modal-close") return close();
    if (b) onAction?.(b.dataset.action, b, close);
    else if (e.target === el) close();
  });
  if (typeof el.showModal === "function") el.showModal();
  else el.setAttribute("open", "");
  stopPages = fitDialog(el);
  return el;
}
export function viewSwitch(view) {
  return (
    '<div class="seg view-switch" aria-label="바다를 보는 방향">' +
    ["top", "side"]
      .map((v) =>
        btn(v === "top" ? "위에서" : "옆에서", "view-" + v, {
          kind: "tab",
          symbol: v === "top" ? "map" : "layers",
          attrs: 'aria-pressed="' + (v === view) + '"',
        }),
      )
      .join("") +
    "</div>"
  );
}
export function panelHead(eyebrow, title, description = "") {
  return (
    '<div class="panel-head"><div><div class="overline">' +
    eyebrow +
    '</div><h1 tabindex="-1">' +
    title +
    "</h1>" +
    (description ? "<p>" + description + "</p>" : "") +
    "</div></div>"
  );
}
