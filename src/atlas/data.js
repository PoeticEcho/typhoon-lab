import rows from './observations.json' with { type: 'json' };

export const JMA_OFFICIAL = 'https://www.jma.go.jp/bosai/map.html#contents=typhoon';
export const KMA_OFFICIAL = 'https://www.weather.go.kr/w/hazard/typhoon/report.do';

export const origins = {
  JMA: { name: '일본 기상청 RSMC 도쿄', url: 'https://www.jma.go.jp/jma/jma-eng/jma-center/rsmc-hp-pub-eg/besttrack.html' },
  NHC: { name: '미국 국립허리케인센터 HURDAT2', url: 'https://www.nhc.noaa.gov/data/#hurdat' },
  IBTrACS: { name: '미국 NOAA NCEI IBTrACS', url: 'https://www.ncei.noaa.gov/products/international-best-track-archive' },
};

export const historicRecords = rows.map(({ fixes, ...row }) => {
  const epoch = Date.parse(row.start);
  // The packed file stores [hours since first fix, longitude, latitude, native wind in m/s,
  // central pressure in hPa, upstream grade, native wind averaging period in minutes].
  const points = fixes.map(([hour,lon,lat,wind,pressure,grade,windMinutes]) => ({
    hour, iso:new Date(epoch+hour*3600000).toISOString(), lon, lat, wind, pressure, grade, windMinutes,
  }));
  const validWinds = points.map(p=>p.wind).filter(v=>v!==null);
  const validPressures = points.map(p=>p.pressure).filter(v=>v!==null);
  const periods = [...new Set(points.map(p=>p.windMinutes).filter(Boolean))].sort((a,b)=>a-b);
  return {...row, kind:'archive', points, sourceUrl:origins[row.agency].url, sourceName:origins[row.agency].name,
    duration:points.at(-1).hour, windPeriods:periods, peakWind:validWinds.length ? Math.max(...validWinds):null,
    minPressure:validPressures.length ? Math.min(...validPressures):null };
}).sort((a,b)=>b.year-a.year||a.name.localeCompare(b.name,'ko'));

export function fixAtHour(record,hour) {
  if(!record?.points.length) return null;
  const points=record.points;
  let low=0,high=points.length-1;
  while(low<high) {
    const mid=Math.ceil((low+high)/2);
    if(points[mid].hour<=hour) low=mid;
    else high=mid-1;
  }
  return points[low];
}

export function utcLabel(iso) {
  if(!iso) return '시각 미상';
  const n=Date.parse(iso);
  return Number.isFinite(n)?new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC':'시각 미상';
}

export function matchesRecord(record, query) {
  const normalized = String(query || '').normalize('NFKC').trim().toLocaleLowerCase();
  if (!normalized) return true;
  const parts = normalized.split(/\s+/);
  const text = [record.name,record.english,record.year,record.basin,record.agency,record.agencyId].join(' ').toLocaleLowerCase();
  return parts.every(part=>text.includes(part));
}
