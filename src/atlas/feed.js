const JMA_BASE = 'https://www.jma.go.jp/bosai/typhoon/data/';
const HOUR = 3600000;
const MAX_ADVISORY_AGE = 18 * HOUR;

// A fresh, unchanged empty advisory index can have a Last-Modified value from many days ago.
async function requestFile(path, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort',cancel,{once:true});
  const timeout = setTimeout(cancel,9000);
  try {
    const response = await fetch(JMA_BASE+path,{cache:'no-store',credentials:'omit',signal:controller.signal});
    if(!response.ok) throw new Error('JMA 응답 '+response.status);
    const date = Date.parse(response.headers.get('date')||'');
    return {data:await response.json(),servedAt:Number.isFinite(date)?date:null};
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort',cancel);
  }
}

function validIso(value) {
  if(typeof value!=='string'||!/[zZ]|[+-]\d\d:\d\d$/.test(value))return null;
  const date=Date.parse(value);
  return Number.isFinite(date)?new Date(date).toISOString():null;
}

function recent(iso, now) {
  if(!iso)return false;
  const age=now-Date.parse(iso);
  return age >= -HOUR && age <= MAX_ADVISORY_AGE;
}

export function parseCurrentIndex(data, now=Date.now()) {
  if(!Array.isArray(data)) throw new Error('JMA 목록 형식이 달라졌어요.');
  return data.map(item=>{
    if(!/^TC\d{4,6}$/.test(item?.tropicalCyclone)||typeof item.category!=='string') {
      throw new Error('JMA 항목을 읽을 수 없어요.');
    }
    const issued=validIso(item.issue);
    const code=String(item.typhoonNumber??'');
    const number=/^\d{4}$/.test(code)?Number(code.slice(-2)):null;
    return {id:item.tropicalCyclone, number, name:number?'제'+number+'호':'열대저기압 '+item.tropicalCyclone,
      category:item.category,issued,fresh:recent(issued,now)};
  }).sort((a,b)=>(b.issued||'').localeCompare(a.issued||''));
}

// The current position must be an analyzed fix at +0 h. A forecast position is never substituted.
export function parseCurrentPosition(rows, now=Date.now()) {
  if(!Array.isArray(rows))return null;
  const candidates=rows.filter(row=>Number.isFinite(row?.advancedHours)&&row.advancedHours===0
    && (row.part?.en==='Analysis'||row.part?.jp==='実況')&&Array.isArray(row.center));
  for(const row of candidates) {
    const [lat,lon]=row.center;
    const iso=validIso(row.validtime?.UTC||row.validtime?.JST);
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||!iso)continue;
    return {lat,lon,iso,fresh:recent(iso,now)};
  }
  return null;
}

export async function fetchCurrentAdvisories(signal) {
  const {data,servedAt}=await requestFile('targetTc.json',signal);
  const now=Date.now();
  if(servedAt!==null && (now-servedAt>24*HOUR||servedAt-now>HOUR))throw new Error('오래된 응답이에요.');
  return {checkedAt:new Date(now).toISOString(),entries:parseCurrentIndex(data,now)};
}

export async function fetchCurrentPosition(id,signal) {
  if(!/^TC\d{4,6}$/.test(id))return null;
  const {data}=await requestFile(id+'/forecast.json',signal);
  return parseCurrentPosition(data);
}
