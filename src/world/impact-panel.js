import {btn, dialog, escapeHTML, icon} from "../ui/dom.js";
import {ending} from "./journal.js";
import {pagerButtons} from "./screen.js";

const number = new Intl.NumberFormat("ko-KR");
const count = value => number.format(value);
export const usd = value => "US$ " + count(value);
export const maemiRecord = "maemi-2003";
export const maemiApproachHour = 192;

function metric(label, value) {
  return "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>";
}

export function impactBadge(button, summary) {
  const caption = summary?.cityCount ? "피해 집계 " + summary.cityCount + "곳" : "피해 집계";
  if (button.lastElementChild?.textContent === caption) return;
  button.innerHTML = icon("notebook", 17) + "<span>" + caption + "</span>";
  button.setAttribute("aria-label", summary?.cityCount
    ? "모의 피해 집계 · 피해가 발생한 도시권 " + count(summary.cityCount) + "곳"
    : "모의 피해 집계");
}

export function impactDialog(app, report, actions, initialStorm) {
  let view = initialStorm ? "cities" : "storms";
  let scope = report.storms.find(storm => storm.id === initialStorm);
  let page = 0;
  const compact = window.innerHeight <= 500;
  const perPage = compact ? 1 : 3;
  const el = dialog(app, "태풍 모의 피해 집계", '<nav class="impact-tabs" aria-label="집계 보기"></nav>' +
    '<dl class="impact-totals"></dl><div class="impact-rows"></div><div class="impact-pager"></div>' +
    '<div class="impact-actions"></div>', (action, button, close) => {
      if (action === "impact-storms" || action === "impact-cities") {
        view = action === "impact-storms" ? "storms" : "cities";
        if (view === "storms") scope = undefined;
        page = 0;
      } else if (action === "impact-page-prev" || action === "impact-page-next") {
        page += action.endsWith("prev") ? -1 : 1;
      } else if (action === "impact-all") {
        scope = undefined;
        page = 0;
      } else if (action.startsWith("impact-storm-")) {
        scope = report.storms.find(storm => storm.id === Number(action.slice(13)));
        view = "cities";
        page = 0;
      } else if (action.startsWith("impact-city-")) {
        const city = (scope || report).cities.find(item => item.id === action.slice(12));
        if (city) { close(); actions.city(city); }
        return;
      } else if (action === "impact-replay" && scope) {
        close();
        actions.replay(scope.id);
        return;
      } else if (action === "impact-real") {
        close();
        actions.history(scope?.recordId || maemiRecord);
        return;
      } else if (action === "impact-sample") {
        close();
        actions.sample();
        return;
      } else if (action === "impact-method") {
        close();
        dialog(app, "모의 피해를 계산하는 방법",
          "<p>태풍 영향권의 지상풍과 모형 인구로 육상 강풍 피해액을 계산합니다. 같은 지역에서 피해가 더 커진 만큼만 누적해요.</p>" +
          "<p>강풍 노출 인구는 17.2 m/s 이상을 경험한 격자에서 계산한 모형 인구입니다. 전체 집계에서는 여러 태풍이 같은 격자를 지나도 한 번만 셉니다.</p>" +
          "<p>도시권별 표는 도시에 배분된 피해를 보여 줍니다. 전체 피해액은 도시권 밖의 피해도 포함하고, 여러 태풍이 겹치면 모형이 기록한 피해 증가분을 한 번만 합산합니다.</p>" +
          '<div class="flow-actions">' + btn("집계로 돌아가기","impact-back",{symbol:"back"}) + '</div>',
          (next,b,exit) => { if (next === "impact-back") { exit(); impactDialog(app,report,actions,scope?.id); } });
        return;
      } else return;
      paint();
      el.querySelector('[data-action="' + (action.startsWith("impact-page-") ? action : "impact-" + view) + '"]:not([disabled])')
        ?.focus({preventScroll:true});
    });
  el.classList.add("impact-dialog");
  paint();

  function paint() {
    const data = scope || report;
    const rows = view === "storms" ? report.storms : data.cities;
    const pages = Math.max(1, Math.ceil(rows.length / perPage));
    page = Math.max(0, Math.min(page, pages - 1));
    el.querySelector(".impact-tabs").innerHTML =
      [["storms","태풍별"],["cities","지역별"]].map(([id,label]) => btn(label,"impact-"+id,
        {kind:"tab",attrs:'aria-pressed="'+(view===id)+'"'})).join("") +
      btn("계산 기준","impact-method",{kind:"text-btn",symbol:"info"});
    el.querySelector(".impact-totals").innerHTML = metric("누적 모의 피해액",usd(data.loss)) +
      metric("강풍 노출 인구",count(data.exposure)+"명") + metric("피해 도시권",count(data.cityCount)+"곳");
    const title = scope ? escapeHTML(scope.name)+" · 지역별 집계" : view === "storms" ? "태풍별 집계" : "도시권별 집계";
    const max = rows[0]?.loss || 0;
    const list = rows.slice(page * perPage, (page + 1) * perPage).map(item => {
      const storm = view === "storms";
      const detail = storm ? (ending[item.endReason] || "진행 중") + " · 최고 중심풍 " + item.peakWind.toFixed(1) + " m/s"
        : "최고 지상풍 " + item.wind.toFixed(1) + " m/s · 노출 " + count(item.exposure) + "명";
      const bar = max > 0 ? 100 * item.loss/max : 0;
      return btn('<span class="impact-row-copy"><strong>'+escapeHTML(item.name)+'</strong><small>'+escapeHTML(detail)+'</small></span>' +
        '<span class="impact-row-value"><strong>'+usd(item.loss)+'</strong><span class="impact-bar" aria-hidden="true" style="--ratio:'+bar+'%"></span></span>' +
        icon(storm ? "next" : "map",16),
        (storm ? "impact-storm-" : "impact-city-")+item.id, {kind:"impact-row"});
    }).join("");
    const empty = scope ? "이 태풍의 강풍에 노출된 도시권이 아직 없습니다." :
      view === "storms" ? "태풍이 생기면 이곳에 나타납니다." : "아직 태풍의 강풍이 도시권에 닿지 않았습니다.";
    el.querySelector(".impact-rows").innerHTML = '<h3>'+title+'</h3>' +
      (list || '<p>'+empty+'</p>');
    el.querySelector(".impact-pager").innerHTML = pages>1 ? pagerButtons("impact-page",page,pages) : "";
    el.querySelector(".impact-actions").innerHTML =
      (scope ? btn("전체 태풍","impact-all",{symbol:"back"}) +
        btn("경로 다시보기","impact-replay",{symbol:"play"}) :
        !rows.length ? btn("매미 경로로 실험","impact-sample",{kind:"primary",symbol:"storm"}) : "") +
      btn(scope?.recordId ? "실제 피해 기록" : "매미 실제 피해","impact-real",{symbol:"notebook"});
  }
}
