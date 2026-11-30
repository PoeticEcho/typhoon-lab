import { btn, dialog } from "../ui/dom.js";
import { challengeCount, researchUnlocked } from "./challenges.js";

const basins = [
  { name: "북서태평양", lon: 140, lat: 19, span: 48 },
  { name: "북대서양", lon: -60, lat: 24, span: 58 },
  { name: "동태평양", lon: -112, lat: 15, span: 55 },
  { name: "인도양", lon: 78, lat: -12, span: 62 },
  { name: "남태평양", lon: 163, lat: -17, span: 58 },
  { name: "세계 지도", lon: 65, lat: 12, span: 360 },
];

export function openResearch(app, earned, showChallenges) {
  if (!researchUnlocked(earned)) {
    const remaining = 3 - challengeCount(earned);
    dialog(app, "자유 연구실", '<p>별 3개를 모으면 자유 연구실이 열려요. 이제 별 ' + remaining +
      '개가 더 필요해요.</p><p>연구실에서는 해역을 바로 바꾸고, 같은 자리에 기상 도구를 최대 세 겹 놓을 수 있어요.</p>' +
      '<div class="dialog-actions">' + btn("도전 목록", "research-progress", { kind: "primary" }) + '</div>',
      (action, button, close) => {
        if (action === "research-progress") { close(); showChallenges(); }
      });
    return;
  }
  const sessions = app.book.sessions;
  const source = sessions.adultWorld;
  if (sessions.researchWorld || !source?.tick && !source?.commands?.length) {
    app.go("lab-research");
    return;
  }
  dialog(app, "어떤 바다에서 연구할까요?", '<p>도전에서 실험하던 바다를 복사하거나, 새 바다에서 자유롭게 시작할 수 있어요.</p>' +
    '<div class="dialog-actions">' + btn("새 바다", "research-fresh") +
    btn("도전 바다 복사", "research-copy", { kind: "primary", symbol: "copy" }) + '</div>',
    (action, button, close) => {
      if (action !== "research-copy" && action !== "research-fresh") return;
      if (action === "research-copy") sessions.researchWorld = source;
      close();
      app.go("lab-research");
    });
}

export function chooseBasin(app, select) {
  dialog(app, "연구할 해역", '<div class="choices research-basins">' +
    basins.map((basin, i) => btn(basin.name, "research-basin-" + i, { kind: "choice", symbol: "map" })).join("") + '</div>',
    (action, button, close) => {
      const basin = basins.find((item, i) => action === "research-basin-" + i);
      if (basin) { close(); select(basin); }
    });
}
