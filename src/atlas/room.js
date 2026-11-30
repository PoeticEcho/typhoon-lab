import { btn, dialog, escapeHTML } from '../ui/dom.js';
import { mapButton, mapScreen, pagerButtons, positionText } from '../world/screen.js';
import { historicRecords, JMA_OFFICIAL, KMA_OFFICIAL, matchesRecord } from './data.js';
import { fetchCurrentAdvisories, fetchCurrentPosition } from './feed.js';
import { cempakaBulletin } from './bulletin-example.js';
import { impactRecords } from './impacts.js';
import './room.css';

const link = (url, label) =>
  '<a class="btn soft" href="' + escapeHTML(url) + '" target="_blank" rel="noopener noreferrer">' + escapeHTML(label) + '</a>';
const official = link(KMA_OFFICIAL, '기상청 발표') + link(JMA_OFFICIAL, '일본기상청 발표');
function koreaTime(iso) {
  if (!iso) return '시각 미기록';
  const date = new Date(Date.parse(iso) + 9 * 3600000);
  return Number.isFinite(+date) ? date.toISOString().slice(0, 16).replace('T', ' ') + ' 한국시간' : '시각 미기록';
}
const measure = (number, unit) => number == null ? '미기록' : number + ' ' + unit;

function nearestFix(points, lon, lat) {
  let best = 0, distance = Infinity;
  points.forEach((fix, index) => {
    const rad = Math.PI / 180;
    const chord = Math.sin((lat-fix.lat)*rad/2)**2 +
      Math.cos(lat*rad)*Math.cos(fix.lat*rad)*Math.sin((lon-fix.lon)*rad/2)**2;
    if (chord < distance) { distance = chord; best = index; }
  });
  return best;
}

export function showArchive(app, {recordId,impact} = {}) {
  let record = historicRecords.find(r => r.id === recordId) || historicRecords.find(r => r.name === '힌남노') || historicRecords[0];
  let index = 0, timer = null, livePoint = null, closed = false;
  // The closest plotted fix locates the reported region; it is not a timestamp of damage.
  function localCases(){
    return (impactRecords[record.id]||[]).map((item,page)=>{
      const [lon,lat]=item.regionCenter;
      const step=nearestFix(record.points,lon,lat),fix=record.points[step];
      const dx=((fix.lon-lon+540)%360-180)*Math.cos((fix.lat+lat)*Math.PI/360);
      return {step,page,near:Math.hypot(dx,fix.lat-lat)<=4,country:item.country};
    });
  }
  let caseLocations=localCases(),nearCase;
  const screen = mapScreen(app, {
    mode: 'archive', title: '실제 태풍 관측소', kicker: '세계의 열대저기압',
    toolbar: mapButton('재생','geo-play','play','primary') + mapButton('다음 관측','atlas-next') +
      mapButton('태풍 선택','atlas-choose','globe') + mapButton('현재 발표','atlas-live','compass'),
    onPoint(lon,lat) {
      if (livePoint) return;
      stop(); index = nearestFix(record.points,lon,lat); paint();
    },
  });
  screen.top(mapButton('지역 피해','atlas-impact','map')+mapButton('북서태평양 기록','atlas-pacific','notebook'));
  const impactButton=screen.$('[data-action="atlas-impact"]');
  screen.$('.geo-extra').innerHTML = '<label class="atlas-clock"><span data-time></span><input type="range" min="0" step="1" aria-label="실제 관측 시각"></label>';
  const slider = screen.$('.atlas-clock input'), nextButton = screen.$('[data-action="atlas-next"]');
  const playButton = screen.$('[data-action="geo-play"]');
  function fit() {
    if (livePoint) screen.map.center(livePoint.lon,livePoint.lat,32);
    else screen.map.fit(record.points);
  }
  function stop() { if (timer!==null) clearInterval(timer); timer=null; screen.play(false); }
  function paint() {
    const point = livePoint || record.points[index];
    impactButton.hidden=!!livePoint;
    nearCase=caseLocations.find(item=>item.near&&item.step===index);
    const impactLabel=nearCase?nearCase.country+' 피해':'지역 피해';
    if(impactButton.textContent!==impactLabel)impactButton.textContent=impactLabel;
    screen.tag(livePoint ? '일본기상청 최근 분석 · ' + livePoint.name : record.year + '년 ' + record.name + ' · ' + record.basin);
    screen.key(livePoint ? '표식 · 발표된 중심 위치' : record===cempakaBulletin ? '첨부 통보문 · 온대저기압으로 바뀐 위치' : '보라색 점선 · 이 시각까지 관측된 경로');
    screen.summary(livePoint ? positionText(point) : '최대풍속 ' + measure(point.wind,'m/s') + ' · 중심기압 ' + measure(point.pressure,'hPa'));
    screen.time(koreaTime(point.iso));
    slider.disabled = !!livePoint;
    slider.max = String(record.points.length-1);
    slider.value = String(index);
    slider.setAttribute('aria-valuetext',koreaTime(point.iso));
    nextButton.disabled = !!livePoint || index===record.points.length-1;
    playButton.disabled = !!livePoint || record.points.length<2;
    if(record.points.length<2) slider.disabled=true;
    screen.map.set({observed:livePoint?[point]:record.points.slice(0,index+1),observedFix:point,point,wind:false,moving:false});
  }
  function advance() {
    if (index < record.points.length-1) index++;
    if (index === record.points.length-1) stop();
    paint();
  }
  function choose(selected) {
    stop(); livePoint = null; record = selected; caseLocations=localCases(); index=0; paint(); fit();
  }
  slider.addEventListener('input', () => {stop(); index=Number(slider.value); paint();});
  function pickRecord() {
    stop();
    let page=0;
    const el=dialog(app,'과거 태풍 '+historicRecords.length+'개',
      '<label class="atlas-find">태풍 이름·연도·바다<input type="search" placeholder="예: 매미, 2022, 북대서양" autocomplete="off"></label><div class="atlas-options"></div><div class="atlas-pages"></div><div class="atlas-example"></div>',
      (act,b,close)=>{
        if (act==='archive-prev'||act==='archive-next') {page+=act==='archive-next'?1:-1; draw();return;}
        if(act==='atlas-cempaka'){close();choose(cempakaBulletin);return;}
        const id=b.dataset.stormId;
        if(id){const selected=historicRecords.find(r=>r.id===id);if(selected){close();choose(selected);}}
      });
    const search=el.querySelector('input');
    function draw(){
      const hits=historicRecords.filter(r=>matchesRecord(r,search.value));
      const pages=Math.max(1,Math.ceil(hits.length/4));
      page=Math.max(0,Math.min(pages-1,page));
      el.querySelector('.atlas-options').innerHTML=hits.length?hits.slice(page*4,page*4+4).map(r=>
        btn(escapeHTML(r.name)+'<small>'+r.year+' · '+escapeHTML(r.basin)+'</small>','atlas-record',
          {kind:'choice atlas-record',attrs:'data-storm-id="'+escapeHTML(r.id)+'" aria-pressed="'+(!livePoint&&r.id===record.id)+'"'})).join(''):'<p>찾은 태풍이 없어요. 이름이나 연도를 바꿔 보세요.</p>';
      el.querySelector('.atlas-pages').innerHTML=hits.length>4?pagerButtons('archive',page,pages):'';
      const sampleMatches=matchesRecord(cempakaBulletin,search.value);
      el.querySelector('.atlas-example').innerHTML=sampleMatches?btn('첨부 통보문 · 츰파카 2026','atlas-cempaka',{kind:'soft'}):'';
      if(!hits.length&&sampleMatches)el.querySelector('.atlas-options').innerHTML='';
    }
    search.addEventListener('input',()=>{page=0;draw();});draw();
  }
  function impacts(){
    stop();
    const items=impactRecords[record.id] || [];
    if (!items.length) {
      dialog(app,record.name+'의 지역 피해','<p>이 자료에는 나라별 피해 조사가 실려 있지 않아 피해 규모를 확인할 수 없어요.</p>');
      return;
    }
    let page=nearCase?.page??0;
    const panel=dialog(app,record.name+'의 지역 피해','<div class="atlas-impact"></div>',
      (act,b,close)=>{
        if(act==='impact-prev'||act==='impact-next'){
          page=Math.max(0,Math.min(items.length-1,page+(act==='impact-prev'?-1:1)));
          draw();
        }
        if(act==='impact-map'){
          const [lon,lat]=items[page].regionCenter;
          index=nearestFix(record.points,lon,lat);close();paint();
          screen.map.fit([record.points[index],{lon,lat}]);
        }
      });
    function draw(){
      const item=items[page];
      panel.querySelector('.atlas-impact').innerHTML='<h3>'+escapeHTML(item.country)+' · '+escapeHTML(item.region)+'</h3>'+
        '<p>'+escapeHTML(item.summary)+'</p><small>태풍이 지나가는 동안 이 지역에 남긴 피해 사례예요. 피해가 생긴 시각은 지역마다 달라요.</small>'+
        '<div class="dialog-actions">'+btn('가까운 관측점 보기','impact-map')+link(item.url,item.source+' 원문')+'</div>'+
        (items.length>1?pagerButtons('impact',page,items.length):'');
    }
    draw();
  }
  function detail(){
    stop();
    if(livePoint){
      dialog(app,livePoint.name+' 최근 중심 위치','<p>'+koreaTime(livePoint.iso)+' · '+positionText(livePoint)+'</p><div class="dialog-actions">'+official+'</div>');return;
    }
    const p=record.points[index];
    if(record===cempakaBulletin){
      dialog(app,'첨부 통보문 · 제32호 츰파카','<p>관측 '+koreaTime(p.iso)+' · '+positionText(p)+'</p><p>중심기압 '+p.pressure+' hPa · 중심 부근 최대풍속 '+p.wind+' m/s</p><p>중심은 '+record.direction+'쪽으로 시속 '+record.motionKmh+' km로 이동했어요. 온대저기압으로 바뀌어 태풍 통보가 끝났어요. 바람은 계속 불고 있었어요.</p><p>기상청 발표 '+koreaTime(record.issued)+' · 첨부 자료의 마지막 관측점 1개</p>'+link(record.sourceUrl,'기상청 태풍통보문'));
      return;
    }
    dialog(app,record.year+'년 '+record.name,'<p>'+koreaTime(p.iso)+' · '+positionText(p)+'</p><p>최대풍속 '+measure(p.wind,'m/s')+
      (p.windMinutes?' ('+p.windMinutes+'분 평균)':'')+' · 중심기압 '+measure(p.pressure,'hPa')+'</p><p>출처 '+escapeHTML(record.sourceName)+' · 관측 '+(index+1)+' / '+record.points.length+'개</p><div class="dialog-actions">'+
      btn('가장 센 시각','atlas-peak',{disabled:record.peakWind===null})+link(record.sourceUrl,'원자료 보기')+'</div>',
      (act,b,close)=>{if(act==='atlas-peak'){index=record.points.findIndex(f=>f.wind===record.peakWind);close();paint();screen.map.center(record.points[index].lon,record.points[index].lat,36);}});
  }
  function liveBulletin(){
    stop();const controller=new AbortController();let entries=[],page=0;
    const el=dialog(app,'일본기상청 현재 발표','<p class="atlas-status" role="status">최근 발표를 확인하고 있어요.</p><div class="atlas-live-list"></div><div class="atlas-live-pages"></div><div class="dialog-actions">'+official+'</div>',
      async(act,b,close)=>{
        if(act==='bulletin-prev'||act==='bulletin-next'){page+=act==='bulletin-next'?1:-1;list();return;}
        const entry=entries.find(r=>r.id===b.dataset.bulletin);
        if(!entry)return;
        const buttons=el.querySelectorAll('[data-bulletin]');buttons.forEach(button=>button.disabled=true);
        status('최근 분석 위치를 읽고 있어요.');
        try{
          const point=await fetchCurrentPosition(entry.id,controller.signal);
          if(!el.isConnected||closed)return;
          if(!point?.fresh){status('최근 분석 위치를 확인할 수 없어요. 공식 발표에서 확인해 주세요.');return;}
          close();livePoint={...point,name:entry.name};paint();fit();
        }catch{if(el.isConnected)status('최근 위치를 불러오지 못했어요. 아래 공식 발표를 열어 주세요.');}
        finally{buttons.forEach(button=>button.disabled=false);}
      },()=>controller.abort());
    const status=s=>{el.querySelector('.atlas-status').textContent=s;};
    function list(){
      const pages=Math.max(1,Math.ceil(entries.length/2));page=Math.min(pages-1,Math.max(0,page));
      el.querySelector('.atlas-live-list').innerHTML=entries.slice(page*2,page*2+2).map(e=>
        btn(escapeHTML(e.name)+' · 위치 보기','atlas-position',{attrs:'data-bulletin="'+escapeHTML(e.id)+'"'})).join('');
      el.querySelector('.atlas-live-pages').innerHTML=pages>1?pagerButtons('bulletin',page,pages):'';
    }
    fetchCurrentAdvisories(controller.signal).then(({entries:all,checkedAt})=>{
      if(closed||!el.isConnected)return;
      entries=all.filter(e=>e.fresh);
      status(koreaTime(checkedAt)+' 확인 · '+(entries.length?'최근 발표 '+entries.length+'건':all.length?'최근 18시간 이내 발표가 없어요.':'발표 목록이 비어 있어요.'));
      list();
    }).catch(()=>{if(el.isConnected)status('일본기상청 발표 목록을 불러오지 못했어요. 아래 공식 발표를 열어 주세요.');});
  }
  const hide=()=>{if(document.hidden)stop();};
  document.addEventListener('visibilitychange',hide);
  paint();fit();
  if(impact && record.id===recordId)impacts();
  return {action(act){
    if(screen.nav(act,fit))return;
    if(act==='geo-play'&&!livePoint&&record.points.length>1){
      if(timer!==null){stop();return;}
      if(index===record.points.length-1)index=0;
      paint();screen.play(true);timer=setInterval(advance,650);
    }else if(act==='atlas-next'&&!livePoint){stop();advance();}
    else if(act==='atlas-impact'&&!livePoint)impacts();
    else if(act==='atlas-choose')pickRecord();
    else if(act==='atlas-live')liveBulletin();
    else if(act==='geo-info')detail();
    else if(act==='atlas-pacific')app.go('observatory');
  },destroy(){closed=true;stop();document.removeEventListener('visibilitychange',hide);screen.end();}};
}
