import {dialog,btn,escapeHTML} from "../ui/dom.js";
import {createWeatherMap} from "../map/weather-map.js";
import {coordinate} from "./tools.js";
import {trackAt} from "./encounters.js";
export const ending={merged:"다른 태풍과 합쳐짐",dissipated:"열대 소용돌이 소멸",extratropical:"온대저기압으로 바뀜"};
export function journalList(app,list,open){
  let page=0;
  const el=dialog(app,"끝난 태풍의 기록",'<div class="journal-list"></div>',(a,b,close)=>{
    if(a==="more"||a==="back"){page+=a==="more"?1:-1;draw();}
    if(a.startsWith("read-")){close();open(Number(a.slice(5)));}
  });
  function draw(){
    const sorted=[...list].reverse(),total=Math.max(1,Math.ceil(sorted.length/3));
    el.querySelector(".journal-list").innerHTML=list.length?sorted.slice(page*3,page*3+3).map(s=>btn(escapeHTML(s.name)+" · "+ending[s.endReason],"read-"+s.id)).join("")+
      '<div class="geo-pager">'+btn("이전","back",{disabled:!page})+(page+1)+" / "+total+btn("다음","more",{disabled:page+1>=total})+"</div>":"<p>태풍이 소멸하거나 다른 태풍에 합쳐지면 이곳에 경로가 남아.</p>";
  }draw();
}
export function stormReplay(app,{storm,others,encounters,merges}){
  if(!storm?.track.length)return;
  let i=0,timer=0,map;
  const last=storm.track.at(-1),end=storm.track.length-1,events=[
    ...encounters.map(e=>({hour:e.closest,text:e.ids.filter(n=>n!==storm.id).join("")+"번과 가까워져 경로에 영향을 주었어 · 약 "+Math.round(e.km)+" km"})),
    ...merges.map(e=>({hour:e.hour,text:e.from+"번이 "+e.into+"번에 합쳐졌어."}))].sort((a,b)=>a.hour-b.hour);
  const minP=Math.min(...storm.track.map(f=>f.pressure).filter(Number.isFinite));
  const el=dialog(app,storm.name+" · 경로 다시보기",'<p>'+(ending[storm.endReason]||storm.stage)+' · 최고 '+storm.peakWind.toFixed(1)+' m/s · 최저 '+Math.round(minP)+' hPa</p><canvas class="replay-chart" aria-label="모형 태풍들의 지난 경로"></canvas><div class="replay-read" aria-live="off"></div><input type="range" aria-label="다시보기 시각" min="0" max="'+end+'" value="0"><div class="flow-actions">'+btn("재생","roll")+btn("다음 만남","near",{disabled:!events.length})+btn("마지막 위치","last")+'</div>',a=>{
    if(a==="roll"){if(timer){stop();return;}if(i===end)i=0;draw();timer=setInterval(()=>{if(i<end)i++;draw();if(i>=end)stop();},150);play.textContent="멈춤";}
    if(a==="last"){stop();i=end;draw();}
    if(a==="near"){stop();const e=events.find(e=>e.hour>storm.track[i].hour)??events[0];i=storm.track.findIndex(p=>p.hour>=e.hour);if(i<0)i=end;draw();}
  },()=>{clearInterval(timer);map?.destroy();});
  const slider=el.querySelector("input"),play=el.querySelector('[data-action="roll"]');
  function stop(){clearInterval(timer);timer=0;play.textContent="재생";}
  map=createWeatherMap(el.querySelector("canvas"),{reduced:()=>true});
  map.fit([...storm.track,...others.flatMap(s=>s.track.filter(p=>p.hour>=storm.track[0].hour&&p.hour<=last.hour))]);
  function draw(){const f=storm.track[i],e=events.filter(e=>e.hour<=f.hour).at(-1);
    map.set({storms:[...others,storm].map(s=>trackAt(s,f.hour)).filter(Boolean),grid:null,wind:false,moving:false,point:f});
    slider.value=String(i);el.querySelector(".replay-read").textContent=f.hour+"시간 · "+coordinate(f.lon,f.lat)+" · "+f.wind.toFixed(1)+" m/s"+(e?" · "+e.hour+"시간에 "+e.text:"");
  }slider.oninput=()=>{stop();i=Number(slider.value);draw();};draw();
}
