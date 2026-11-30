import { intensityTendency, pressureDeficit } from "../core/upstream.ts";
import { clamp, wrapLon } from "../map/map-geometry.js";
import { footLand, gridFor, move, offsetKm, sourceAnomaly, toolDefinition, weatherAt } from "./environment.js";

export { VOYAGE_TOOLS, weatherAt } from "./environment.js";
export const VOYAGE_MAX_HOURS=336;
export const VOYAGE_VERSION="bada-voyage-1";
const STEP=.25;
const ticks=hour=>clamp(Math.round((Number(hour)||0)/STEP),0,VOYAGE_MAX_HOURS/STEP);
const finite=(value,defaultValue)=>Number.isFinite(value)?value:defaultValue;
const stageNames={growth:"발달 중인 태풍",steady:"태풍",weakening:"약해지는 태풍",depression:"약해진 열대저압부",ended:"열대 소용돌이 소멸"};

export function createVoyage(input) {
  if(!input || !Number.isFinite(input.lon) || !Number.isFinite(input.lat) || !Number.isFinite(input.wind) || input.wind<=0 || input.ended || (input.wind<17 && !Number.isFinite(input.reached))) {
    throw new RangeError("태풍 단계에 도달한 실험의 살아 있는 소용돌이가 필요합니다.");
  }
  const seed={
    id:input.id??"m5-vortex",name:input.name||"내 태풍",lon:wrapLon(input.lon),lat:clamp(input.lat,-85,85),
    wind:input.wind,pressure:finite(input.pressure,1004-pressureDeficit(input.wind)),
    temp:finite(input.temp,29),humidity:finite(input.humidity,80),shear:finite(input.shear,3),
    seedHour:finite(input.seedHour,finite(input.hour,0)),reached:finite(input.reached,finite(input.seedHour,finite(input.hour,0))),
    born:Number.isFinite(input.born)?input.born:null
  };
  seed.anomaly=sourceAnomaly(seed,seed.pressure+pressureDeficit(seed.wind));
  return {version:VOYAGE_VERSION,seed,actions:[]};
}

export function intervene(voyage,hour,type,lon,lat) {
  const def=toolDefinition(type);
  if(!def || !Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat)>90) return voyage;
  const action={elapsed:ticks(hour)*STEP,type,lon:wrapLon(lon),lat};
  // Replacing an equivalent drop avoids repeatedly stacking one patch on touch.
  const other=voyage.actions.filter(a=>!(a.elapsed===action.elapsed && a.type===type && Math.abs(a.lon-action.lon)<.02 && Math.abs(a.lat-lat)<.02));
  return {...voyage,actions:[...other,action].sort((a,b)=>a.elapsed-b.elapsed)};
}

function event(state,type,title,detail,seed) {
  return {id:type+"-"+state.tick,type,title,detail,elapsed:state.tick*STEP,hour:seed.seedHour+state.tick*STEP,lon:state.lon,lat:state.lat,wind:state.wind};
}
function sample(s,seed) {
  return {lon:s.lon,lat:s.lat,wind:s.wind,pressure:s.pressure,stage:s.stage,elapsed:s.tick*STEP,hour:seed.seedHour+s.tick*STEP,land:s.local.land};
}

const histories=new WeakMap();
function initial(voyage) {
  const seed=voyage.seed, local=weatherAt(voyage,seed.lon,seed.lat,0);
  const point={tick:0,lon:seed.lon,lat:seed.lat,wind:seed.wind,pressure:seed.pressure,stage:seed.wind>=17?"steady":"depression",local,distanceKm:0,peakTick:0};
  const history={states:[point],samples:[sample(point,seed)],events:[
    event(point,"start","내 태풍이 항해를 시작했어","네가 키운 태풍이 같은 위치와 바람 세기에서 출발해.",seed)
  ],endedAt:null};
  histories.set(voyage,history);
  return history;
}

// The background wind steers the centre. Its own spinning wind is added by the
// map, never used to advect the centre. A small westward/poleward beta drift is
// calculated from vortex strength, the same separation as the source engine.
function motion(local,wind) {
  const beta=.55+.5*clamp(wind/40,0,1);
  return {u:local.u-beta,v:local.v+(local.lat>=0?1:-1)*1.35*beta};
}
function evolve(voyage,history) {
  const seed=voyage.seed, prev=history.states.at(-1);
  const elapsed=prev.tick*STEP;
  const start=weatherAt(voyage,prev.lon,prev.lat,elapsed);
  const drift=motion(start,prev.wind);
  const half=move(prev,drift.u*3.6*STEP/2,drift.v*3.6*STEP/2);
  const env=weatherAt(voyage,half.lon,half.lat,elapsed+STEP/2);
  const steer=motion(env,prev.wind);
  const pos=move(prev,steer.u*3.6*STEP,steer.v*3.6*STEP);
  const local=weatherAt(voyage,pos.lon,pos.lat,elapsed+STEP);
  const fraction=footLand(env,prev.wind);
  const cooling=Math.max(0,27-env.temp);
  const dry=Math.max(0,(68-env.humidity)/100);
  const tendency=intensityTendency({
    temperature:env.temp,humidity:env.humidity/100,shear:env.shear,pressure:env.pressure,land:env.land,
    airHeating:0,updraft:0,instability:0,cooling,drying:dry
  },prev.wind,fraction);
  const wind=clamp(prev.wind+tendency*STEP,0,85);
  const ended=wind<10 && tendency<0;
  const stage=ended?"ended":wind<17?"depression":tendency<-.08?"weakening":tendency>.08?"growth":"steady";
  const tick=prev.tick+1;
  const delta=offsetKm(prev,pos);
  const state={
    ...pos,tick,wind,pressure:local.pressure-pressureDeficit(wind),local,stage,
    distanceKm:prev.distanceKm+Math.hypot(delta.x,delta.y),
    peakTick:wind>history.states[prev.peakTick].wind?tick:prev.peakTick
  };
  history.states.push(state);
  const count=history.events.length;
  const note=(kind,title,detail)=>history.events.push(event(state,kind,title,detail,seed));
  const seen=kind=>history.events.some(e=>e.type===kind);
  if(!prev.local.land && local.land)note("landfall","중심이 육지에 닿았어","바다가 주던 열과 물기가 줄고 땅의 마찰을 받아.");
  if(prev.local.land && !local.land)note("sea","다시 바다로 나왔어","물의 온도와 구름이 다시 자라는지 살펴봐.");
  if(!local.land && prev.local.temp>=26 && local.temp<26 && !seen("coolwater"))note("coolwater","서늘한 바다를 지나","중심 아래 바다가 식으면서 공급되는 열이 줄어.");
  const oldPeak=history.states[prev.peakTick].wind;
  if(wind>=seed.wind+1.5 && !seen("growth"))note("growth","바다 위에서 더 자랐어","따뜻한 바다와 촉촉한 공기가 중심의 바람을 키워.");
  if(wind>=33 && prev.wind<33 && !seen("strong"))note("strong","중심 가까운 바람이 더 세졌어","모형 최대풍속이 초속 33m를 넘었어.");
  if(!seen("weakening") && oldPeak-wind>=1 && tendency<0){
    const reason=fraction>=.4?"육지 위에서 바다의 열과 물기가 줄었어.":cooling>=1?"서늘한 물에서 바다의 열 공급이 줄었어.":env.shear>15?"높은 곳과 낮은 곳의 바람 차이가 구름 중심을 밀었어.":env.humidity<60?"건조한 공기 속에서 구름이 이어지기 어려워.":"이곳의 바다와 공기에서는 지금 세기를 유지하기 어려워.";
    note("weakening","태풍이 약해지기 시작했어",reason);
  }
  if(prev.wind>=17 && wind<17)note("depression","열대저압부로 약해졌어","중심 가까운 모형 최대풍속이 초속 17m 아래로 내려갔어.");
  if(prev.wind<17 && wind>=17)note("reformed","태풍의 세기로 돌아왔어","소용돌이가 남아 있는 동안 바다와 공기가 다시 발달을 도왔어.");
  if(ended){
    history.endedAt=tick*STEP;
    note("ended","열대 소용돌이가 흩어졌어","이 모형에서는 중심 바람이 초속 10m보다 약해져 추적을 마쳐. 주변 바람은 계속 흘러.");
  }
  if(tick%4===0 || history.events.length>count)history.samples.push(sample(state,seed));
}

export function voyageFrame(voyage,hour) {
  const target=ticks(hour);
  const h=histories.get(voyage)??initial(voyage);
  while(h.states.length<=target && h.endedAt===null)evolve(voyage,h);
  const s=h.states[Math.min(target,h.states.length-1)],seed=voyage.seed;
  const elapsed=s.tick*STEP;
  const peak=sample(h.states[s.peakTick],seed);
  const track=h.samples.filter(p=>p.elapsed<=elapsed);
  if(track.at(-1).elapsed!==elapsed)track.push(sample(s,seed));
  const effects=voyage.actions.filter(a=>a.elapsed<=elapsed && elapsed-a.elapsed<toolDefinition(a.type).duration).map(a=>({...a,radiusKm:toolDefinition(a.type).radiusKm}));
  const ended=s.stage==="ended";
  const current=weatherAt(voyage,s.lon,s.lat,elapsed);
  const steer=motion(current,s.wind);
  const storm={
    id:seed.id,name:seed.name,lon:s.lon,lat:s.lat,wind:s.wind,pressure:s.pressure,stage:s.stage,ended,
    radiusKm:clamp(67-.55*s.wind,26,65),galeRadiusKm:clamp(100+4.8*(s.wind-17),60,365),
    steering:steer,track
  };
  return {
    elapsed,hour:seed.seedHour+elapsed,stage:s.stage,stageLabel:stageNames[s.stage],local:current,storm,
    peakWind:peak.wind,peak,distanceKm:s.distanceKm,ended,endedAt:ended?h.endedAt:null,steering:steer,
    foundHour:seed.reached,events:h.events.filter(e=>e.elapsed<=elapsed),
    focus:{lon:s.lon,lat:s.lat},storms:[storm],effects,grid:gridFor(voyage,elapsed)
  };
}

