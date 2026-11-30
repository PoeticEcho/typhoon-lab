import { clamp, DEG, isLand, lonDelta, wrapLon } from "../map/map-geometry.js";

export const VOYAGE_TOOLS = [
  { id: "warm", label: "따뜻한 바다", description: "지나갈 바다를 데워요.", radiusKm: 440, duration: 82, temp: 4 },
  { id: "cool", label: "차가운 바다", description: "지나갈 바다를 식혀요.", radiusKm: 440, duration: 82, temp: -6 },
  { id: "moisture", label: "촉촉한 공기", description: "구름 곁에 물기를 보태요.", radiusKm: 390, duration: 72, humidity: 22 },
  { id: "dry", label: "건조한 공기", description: "구름 곁의 물기를 줄여요.", radiusKm: 390, duration: 72, humidity: -43 },
  { id: "low-shear", label: "작은 바람 차이", description: "위아래 바람을 비슷하게 해요.", radiusKm: 420, duration: 75, shear: -12 },
  { id: "high-shear", label: "큰 바람 차이", description: "위아래 바람이 다르게 불어요.", radiusKm: 420, duration: 75, shear: 23 },
  { id: "high", label: "고기압", description: "고기압 둘레의 흐름이 태풍의 길을 바꿔요.", radiusKm: 650, duration: 100, pressure: 12 },
  { id: "low", label: "저기압", description: "저기압 둘레의 흐름이 태풍의 길을 바꿔요.", radiusKm: 650, duration: 100, pressure: -12 },
];
const toolsById = new Map(VOYAGE_TOOLS.map(tool => [tool.id,tool]));
export const toolDefinition = id => toolsById.get(id);
const KM_LAT = 111.2;
const cosine = lat => Math.max(0.12, Math.cos(lat*DEG));
const smooth = (a,b,v) => {
  const t=clamp((v-a)/(b-a),0,1);
  return t*t*(3-2*t);
};
export function offsetKm(a,b) {
  return { x: lonDelta(b.lon,a.lon)*KM_LAT*cosine((b.lat+a.lat)/2), y:(b.lat-a.lat)*KM_LAT };
}
export function move(point,eastKm,northKm) {
  const lat=clamp(point.lat+northKm/KM_LAT,-87.5,87.5);
  return {lat,lon:wrapLon(point.lon+eastKm/(KM_LAT*cosine((lat+point.lat)/2)))};
}

// Stationary teaching weather for the western North Pacific, not a dated analysis.
// Tropical easterlies turn into mid-latitude westerlies. The heat supply falls
// poleward, with a warmer western-boundary current east of Taiwan and Japan.
function background(lon,lat,land) {
  const a=Math.abs(lat), hemi=lat<0?-1:1;
  const wave=Math.sin(lonDelta(lon,130)*DEG*3);
  const currentLon=122 + Math.max(0,a-23)*0.94;
  const current=1.7*Math.exp(-Math.pow(lonDelta(lon,currentLon)/3.1,2))*smooth(21,28,a)*(1-smooth(35,46,a));
  const temp=clamp(29.35 + 0.46*wave - .34*Math.max(0,a-22) - .13*Math.max(0,a-32) + current,2,31.5);
  const humidity=clamp(81 - .83*Math.max(0,a-22) - (land?18:0) + 2.8*wave,30,88);
  const shear=clamp(5 + .85*Math.max(0,a-25) + 2*wave,2,36);
  const pressure=1009+3.4*Math.exp(-Math.pow((a-26)/10,2))+1.2*wave;
  const u=-5.05 + 14.1*smooth(25,42,a) -.8*Math.cos(lonDelta(lon,138)*DEG*2);
  const v=hemi*(2.45 + 2.3*smooth(18,37,a) + .55*Math.cos(lonDelta(lon,137)*DEG*4));
  return {lon,lat,land,temp,humidity,shear,pressure,u,v};
}

export function sourceAnomaly(seed, birthPressure) {
  const neutral=background(seed.lon,seed.lat,isLand(seed.lon,seed.lat));
  return {temp:seed.temp-neutral.temp,humidity:seed.humidity-neutral.humidity,shear:seed.shear-neutral.shear,pressure:birthPressure-neutral.pressure};
}

function localWeather(seed, lon, lat, land) {
  const local=background(lon,lat,land);
  const delta=offsetKm(seed,local);
  const seedSupport=Math.exp(-(delta.x*delta.x+delta.y*delta.y)/(470*470));
  for(const k of ["temp","humidity","shear","pressure"])local[k]+=seed.anomaly[k]*seedSupport;
  return local;
}

// Compact circular footprint, flat in the inner core and smoothly tapered at
// the edge. The atmosphere/moisture tools fade as their air and water mix.
function addTool(local, patch, def, elapsed) {
  const age=elapsed-patch.elapsed;
  if(age<0 || age>=def.duration)return;
  const delta=offsetKm(patch,local);
  const radius=Math.hypot(delta.x,delta.y);
  if(radius>=def.radiusKm)return;
  const mix=(1-smooth(.32,1,radius/def.radiusKm))*(1-smooth(.32,1,age/def.duration));
  if(def.temp && !local.land)local.temp+=def.temp*mix;
  if(def.humidity)local.humidity+=def.humidity*mix;
  if(def.shear)local.shear+=def.shear*mix;
  if(def.pressure){
    local.pressure+=def.pressure*mix;
    if(radius>0.2){
      const hemi=patch.lat<0?-1:1;
      const sense=Math.sign(def.pressure)*hemi;
      const peak=7.5*Math.sin(Math.PI*radius/def.radiusKm)*mix;
      local.u+=sense*delta.y/radius*peak;
      local.v-=sense*delta.x/radius*peak;
    }
  }
}
function boundWeather(w) {
  w.temp=clamp(w.temp,2,33);
  w.humidity=clamp(w.humidity,22,98);
  w.shear=clamp(w.shear,0,38);
  w.pressure=clamp(w.pressure,975,1040);
  w.sst=w.land?null:w.temp;
  return w;
}
export function weatherAt(voyage,lon,lat,elapsed) {
  const local=localWeather(voyage.seed,lon,lat,isLand(lon,lat));
  for(const patch of voyage.actions) {
    if(patch.elapsed>elapsed)break;
    const def=toolDefinition(patch.type);
    if(def)addTool(local,patch,def,elapsed);
  }
  return boundWeather(local);
}

export function footLand(point,wind) {
  const radius=clamp(43+.28*wind,44,70);
  let land=point.land?2:0;
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    const p=move(point,Math.sin(angle)*radius,Math.cos(angle)*radius);
    if(isLand(p.lon,p.lat))land++;
  }
  return land/10;
}

const SHAPE={cols:120,rows:61,west:-180,south:-90,step:3,includesVortices:false};
const VALUES=["temp","humidity","pressure","shear","u","v"];
let land;
function gridLand() {
  if(land)return land;
  land=new Uint8Array(SHAPE.rows*SHAPE.cols);
  for(let row=0;row<SHAPE.rows;row++) for(let col=0;col<SHAPE.cols;col++) {
    land[row*SHAPE.cols+col]=Number(isLand(SHAPE.west+col*SHAPE.step,SHAPE.south+row*SHAPE.step));
  }
  return land;
}
const baseGrids=new WeakMap();
function baseGrid(seed){
  if(baseGrids.has(seed))return baseGrids.get(seed);
  const g={...SHAPE,land:gridLand()};
  for(const k of VALUES)g[k]=new Float32Array(g.land.length);
  for(let row=0;row<g.rows;row++) for(let col=0;col<g.cols;col++) {
    const i=row*g.cols+col;
    const w=boundWeather(localWeather(seed,g.west+col*g.step,g.south+row*g.step,Boolean(g.land[i])));
    for(const k of VALUES)g[k][i]=w[k];
  }
  baseGrids.set(seed,g);
  return g;
}
// Weather outside placed tools is stationary. Only recompute affected grid
// cells; never rasterise all coasts or duplicate the background on every frame.
const adjustedGrids=new WeakMap();
export function gridFor(voyage,elapsed) {
  const g=baseGrid(voyage.seed);
  const epoch=Math.floor(elapsed);
  const active=voyage.actions.filter(action=>action.elapsed<=elapsed && elapsed-action.elapsed<(toolDefinition(action.type)?.duration??0));
  if(!active.length)return g;
  const previous=adjustedGrids.get(voyage);
  if(previous?.epoch===epoch && previous.count===active.length)return previous.grid;
  const next={...g};
  for(const k of VALUES) next[k]=g[k].slice();
  const indices=new Set();
  for(const p of active){
    const radius=toolDefinition(p.type).radiusKm;
    const latSpan=radius/KM_LAT;
    const lonSpan=latSpan/cosine(Math.min(87,Math.abs(p.lat)+latSpan));
    const a=clamp(Math.floor((p.lat-latSpan-g.south)/g.step),0,g.rows-1);
    const b=clamp(Math.ceil((p.lat+latSpan-g.south)/g.step),0,g.rows-1);
    const c=Math.floor((p.lon-lonSpan-g.west)/g.step);
    const d=Math.ceil((p.lon+lonSpan-g.west)/g.step);
    for(let row=a;row<=b;row++) for(let col=c;col<=d;col++) indices.add(row*g.cols+((col%g.cols)+g.cols)%g.cols);
  }
  for(const i of indices){
    const lon=g.west+(i%g.cols)*g.step,lat=g.south+Math.floor(i/g.cols)*g.step;
    const w=weatherAt(voyage,lon,lat,elapsed);
    for(const k of VALUES)next[k][i]=w[k];
  }
  adjustedGrids.set(voyage,{epoch,count:active.length,grid:next});
  return next;
}

