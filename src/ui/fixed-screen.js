const button = (text, name) => {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = text;
  if (name) el.setAttribute("aria-label", name);
  return el;
};

function watchSize(element, update) {
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
  ro?.observe(element);
  window.addEventListener("resize", update);
  return () => { ro?.disconnect(); window.removeEventListener("resize", update); };
}

export function installScreen(root) {
  const height = () => {
    const viewport = window.visualViewport;
    const value = viewport && Math.abs(viewport.scale - 1) < 0.01 ? viewport.height : window.innerHeight;
    if (value) document.documentElement.style.setProperty("--screen-height", Math.floor(value) + "px");
  };
  height();
  window.addEventListener("resize", height);
  window.visualViewport?.addEventListener("resize", height);
  const footer = root.querySelector(".site-footer");
  const credits = footer?.querySelector('[data-action="credits"]');
  const nav = root.querySelector(".nav-wrap");
  if (credits && nav) {
    credits.className = "screen-credits";
    credits.setAttribute("aria-label", credits.textContent);
    credits.title = credits.textContent;
    credits.innerHTML = '<span aria-hidden="true">ⓘ</span>';
    nav.append(credits);
    footer.remove();
  }
}

// Keep actual form elements mounted, including sliders and canvas event handlers.
// A short screen groups complete controls into pages using their natural text heights.
function paginate(host, body, name) {
  host.classList.add("screen-pages");
  body.classList.add("screen-sheet");
  const nav = document.createElement("div");
  nav.className = "screen-pager";
  nav.setAttribute("role", "group");
  nav.setAttribute("aria-label", name + " 페이지");
  const back = button("이전", name+" 이전 페이지");
  const forward = button("다음", name+" 다음 페이지");
  const count = document.createElement("span");
  count.setAttribute("aria-live", "polite");
  nav.append(back, count, forward);
  host.append(nav);
  let alive = true, job = 0, page = 0, pages = [], anchor = null;
  const box = el => el.getBoundingClientRect();
  const number = value => parseFloat(value) || 0;
  function available() {
    const style = getComputedStyle(body);
    return body.clientHeight - number(style.paddingTop) - number(style.paddingBottom) - 1;
  }
  function paint() {
    page = Math.max(0,Math.min(page,pages.length-1));
    pages.forEach((items,index) => items.forEach(el => el.toggleAttribute("data-page-away", index !== page)));
    anchor = pages[page]?.[0];
    nav.hidden = pages.length <= 1;
    back.disabled = page === 0;
    forward.disabled = page >= pages.length - 1;
    const status = (page+1) + " / " + Math.max(1,pages.length);
    if (count.textContent !== status) count.textContent = status;
  }
  function recalculate() {
    job = 0;
    if(!alive || !body.isConnected || !body.clientWidth || !host.clientHeight) return;
    const previous = anchor?.isConnected ? anchor : null;
    body.querySelectorAll("[data-page-away],[data-split-group]").forEach(el => {
      el.removeAttribute("data-page-away"); el.removeAttribute("data-split-group");
    });
    nav.hidden = true;
    const gap = number(getComputedStyle(body).rowGap);
    const visible = el => el.getClientRects().length > 0 && getComputedStyle(el).display !== "none" && box(el).height > 0;
    const items = Array.from(body.children).filter(visible);
    const height = el => {
      const css = getComputedStyle(el);
      return box(el).height + number(css.marginTop) + number(css.marginBottom);
    };
    let room = available();
    if (items.reduce((h, el, i) => h + height(el) + (i ? gap : 0), 0) <= room) {
      pages = [items]; page = 0; paint(); return;
    }
    nav.hidden = false;
    room = Math.max(32,available());
    const flow = items.flatMap(el => {
      if(height(el) <= room || !el.matches(".flow-actions,.choices,.fork-keys,.map-shortcuts,.param-set,.small-actions,.dialog-actions,.download-links")) return [el];
      el.setAttribute("data-split-group","");
      return Array.from(el.children).filter(visible);
    });
    let group = [], used = 0;
    pages = [];
    for(const child of flow) {
      const h = height(child);
      if(group.length && used + gap + h > room) { pages.push(group); group=[]; used=0; }
      used += (group.length ? gap : 0) + h;
      group.push(child);
    }
    if (group.length) pages.push(group);
    const anchored = pages.findIndex(p=>p.includes(previous));
    page = anchored >= 0 ? anchored : 0;
    paint();
  }
  const refresh = () => {
    if (alive && !job) job = requestAnimationFrame(recalculate);
  };
  back.addEventListener("click", () => { page--; paint(); });
  forward.addEventListener("click", () => { page++; paint(); });
  const stopWatching = watchSize(host,refresh);
  const observer = new window.MutationObserver(refresh);
  observer.observe(body,{childList:true,subtree:true,characterData:true});
  refresh();
  return {
    refresh,
    reveal(el) {
      const next = pages.findIndex(items=>items.some(item=>item===el || item.contains(el)));
      if(next>=0) { page=next; paint(); }
    },
    stop() { alive=false; cancelAnimationFrame(job);stopWatching();observer.disconnect(); }
  };
}

function wrapPages(body,name) {
  const host = document.createElement("div");
  body.parentNode.insertBefore(host,body);
  host.append(body);
  return paginate(host,body,name);
}

export function fitDialog(el) {
  const head = el.querySelector(".dialog-head");
  const content = document.createElement("div");
  const frame = document.createElement("div");
  for(const node of Array.from(el.childNodes)) if(node!==head) content.append(node);
  frame.append(content); el.append(frame);
  el.classList.add("screen-dialog");
  const pager = paginate(frame,content,"안내");
  const stop = () => pager.stop();
  el.addEventListener("close",stop,{once:true});
  return stop;
}

function missionCards(main, focusMissions) {
  const list = main.querySelector(".mission-grid");
  if (!list) return () => {};
  const cards = Array.from(list.children);
  const nav = main.querySelector(".mission-pages");
  const back = nav.querySelector("[data-cards-back]");
  const next = nav.querySelector("[data-cards-next]");
  const count = nav.querySelector(".cards-page");
  let start = 0, perPage = 5;
  const current = cards.findIndex(el=>el.getAttribute("aria-label")?.includes("시작하기"));
  if(focusMissions) start = Math.max(0,current);
  function paint(){
    const w = main.clientWidth || window.innerWidth;
    const h = window.innerHeight;
    perPage = ((h<=510 && w<1000) ? (w<680?1:2) : w<540?2:w<770?3:5);
    const pages = Math.ceil(cards.length/perPage);
    start = Math.max(0,Math.min(Math.floor(start/perPage),pages-1))*perPage;
    list.style.setProperty("--home-cols",String(perPage));
    cards.forEach((card,i)=>card.hidden=(i<start||i>=start+perPage));
    nav.hidden = pages<=1;
    list.parentElement.classList.toggle('is-paged', pages>1);
    count.textContent = (1+Math.floor(start/perPage))+" / "+pages;
    back.disabled=start===0; next.disabled=start+perPage>=cards.length;
  }
  back.addEventListener("click",()=>{start-=perPage; paint();});
  next.addEventListener("click",()=>{start+=perPage; paint();});
  const stop = watchSize(main,paint);
  paint();
  return stop;
}

function labControls(main) {
  const lab = main.querySelector(".lab-layout");
  const side = lab.querySelector(".control-panel");
  const tabs = document.createElement("div");
  tabs.className = "screen-stations";
  tabs.setAttribute("role","group"); tabs.setAttribute("aria-label","미션 화면");
  const sea = button("관찰 창"), controls = button("조작대");
  tabs.append(sea,controls);
  const heading = main.querySelector(".story-heading");
  heading.append(tabs);
  const fit = wrapPages(side,"조작대");
  const frame = side.parentElement;
  frame.classList.add("station-controls");
  let pane = "controls";
  function select(which, focus=false) {
    pane=which;
    lab.dataset.station=pane;
    sea.setAttribute("aria-pressed",String(pane==="sea"));
    controls.setAttribute("aria-pressed",String(pane==="controls"));
    if(focus && tabs.getClientRects().length) (pane==="sea"?sea:controls).focus({preventScroll:true});
    fit.refresh();
  }
  sea.addEventListener("click",()=>select("sea"));
  controls.addEventListener("click",()=>select("controls"));
  let mode="", count="";
  function panelChanged() {
    const observing=lab.querySelector(".sim-card")?.dataset.guided==="observe";
    const current=observing?"observe":side.querySelector(".stamp-win")?"done":side.querySelector('[data-action^="m-answer-"]')?"answer":side.querySelector('[data-action="lab-quiz"]')?"compare":"setup";
    const progress=side.querySelector(".observed-count")?.textContent || "";
    if(mode && mode!==current) select(current==="compare"||current==="observe"?"sea":"controls",true);
    else if(count && progress && progress!==count) select("controls",true);
    mode=current; count=progress;
  }
  const sideObserver = new window.MutationObserver(panelChanged);
  sideObserver.observe(side,{childList:true,subtree:true});
  panelChanged(); select(mode==="observe"?"sea":"controls");
  const clicked=e=>{
    const action=e.target.closest('[data-action]')?.dataset.action || "";
    if(e.target.closest(".scene-answer")) select("controls",true);
    if(action.startsWith("m-select-")) select("sea",true);
    if(action==="m-hint"||action==="lab-hint") requestAnimationFrame(()=>fit.reveal(side.querySelector(".feedback")));
  };
  main.addEventListener("click",clicked);
  return ()=>{fit.stop();sideObserver.disconnect();main.removeEventListener("click",clicked);};
}

export function mountScreen(main, route, params = {}) {
  let cleanup=()=>{};
  const lab=main.querySelector(".lab-layout");
  main.dataset.screen = lab ? "lesson" : route;
  if(route==="home") cleanup=missionCards(main,params.focusMissions);
  else if(lab && !lab.classList.contains("guided-layout")) cleanup=labControls(main);
  else if(route==="notebook") {
    const list=main.querySelector(".entry-list");
    if(list) cleanup=wrapPages(list,"관찰 기록").stop;
  }
  return cleanup;
}

