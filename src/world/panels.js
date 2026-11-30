import {btn,dialog,escapeHTML,icon} from '../ui/dom.js';
import {toolGroups,toolInfo,layerNames,climates,coordinate} from './tools.js';
import {mapButton,pagerButtons,readingText} from './screen.js';

export function chooseTool(app,selected,pick) {
  let index=Math.max(0,toolGroups.findIndex(g=>g.tools.some(t=>t[0]===selected)));
  const el=dialog(app,'지도에 놓을 도구','<div class="geo-dialog-body"></div>',(a,b,close)=>{
    if(a==='grp-prev'||a==='grp-next'){index+=a==='grp-next'?1:-1;draw();return;}
    if(a.startsWith('use-')){close();pick(a.slice(4));}
  });
  function draw(){
    const g=toolGroups[index];
    el.querySelector('.geo-dialog-body').innerHTML='<h3>'+g.name+'</h3><div class="tool-tiles">'+g.tools.map(([id,label,symbol])=>btn(label,'use-'+id,{symbol,kind:'tool-tile',attrs:'aria-pressed="'+(id===selected)+'"'})).join('')+'</div>'+pagerButtons('grp',index,toolGroups.length);
  }
  draw();
}
export function chooseDisplay(app,layer,wind,update,{adult=false,contours=false}={}){
  const el=dialog(app,'지도에 표시하기','<div class="geo-dialog-body"></div>',(a,b,close)=>{
    if(a==='wind-traces'){wind=!wind;update(layer,wind,contours);draw();}
    else if(a==='contour-toggle'){contours=!contours;update(layer,wind,contours);draw();}
    else if(a.startsWith('layer-')){layer=a.slice(6);update(layer,wind,contours);draw();}
    else if(a==='view-done')close();
  });
  function draw(){el.querySelector('.geo-dialog-body').innerHTML='<div class="layer-grid">'+Object.entries(layerNames).filter(([key])=>adult||key!=="rain").map(([k,v])=>btn(v,'layer-'+k,{kind:'choice',attrs:'aria-pressed="'+(k===layer)+'"'})).join('')+btn('바람 자국 '+(wind?'켜짐':'꺼짐'),'wind-traces',{kind:'choice',symbol:'wind',attrs:'aria-pressed="'+wind+'"'})+(adult?btn('등압선 '+(contours?'켜짐':'꺼짐'),'contour-toggle',{kind:'choice',symbol:'layers',attrs:`aria-pressed="${contours}"` }):'')+'</div>'+btn('지도 보기','view-done',{kind:'primary'});}
  draw();
}
export function worldSettings(app,frame,change,action){
  let page=0;
  const el=dialog(app,'세계 실험 설정','<div class="geo-dialog-body"></div>',(a,b,close)=>{
    if(a==='settings-next'||a==='settings-prev'){page+=a.endsWith('next')?1:-1;draw();return;}
    if(a==='save-climate'){const p=climates[page-1],v=el.querySelector('input').valueAsNumber;close();change({kind:'climate',key:p.key,value:v});return;}
    if(a.startsWith('month-')){close();change({kind:'season',day:Number(a.slice(6))});return;}
    if(a==='new-world'){close();action('new');return;}
    if(a==='undo-world'){close();action('undo');return;}
    if(a==='genesis'){close();change({kind:'genesis',on:!frame.genesis});return;}
    if(a==='column'){close();app.go('column');}
  });
  const body=el.querySelector('.geo-dialog-body');
  function draw(){
    let html='';
    if(page===0)html='<h3>바다와 씨앗</h3><div class="tool-tiles">'+mapButton(frame.genesis?'자연 발생 끄기':'자연 발생 켜기','genesis','storm')+
      btn('마지막 배치 취소','undo-world',{symbol:'restart',disabled:!frame.log.commands.length})+mapButton('새 세계 만들기','new-world','globe')+mapButton('두 바다 비교 실험','column','copy')+'</div>';
    else if(page<=3){
      const p=climates[page-1];const v=frame.climate[p.key];
      html='<h3>'+p.label+'</h3><label class="climate-set">'+escapeHTML(p.label)+' <output>'+v+p.unit+'</output><input aria-label="'+p.label+'" type="range" min="'+p.min+'" max="'+p.max+'" step=".1" value="'+v+'"></label>'+mapButton('적용','save-climate','check','primary');
    }else html='<h3>계절 고르기</h3><div class="tool-tiles">'+[[14,'1월'],[104,'4월'],[195,'7월'],[287,'10월']].map(([d,v])=>mapButton(v,'month-'+d,'sun')).join('')+'</div>';
    body.innerHTML=html+pagerButtons('settings',page,5);
    if(page>0&&page<4)body.querySelector('input').oninput=e=>body.querySelector('output').value=e.target.value+'°C';
  }
  draw();
}
export function positionPanel(app,{point,reading,tool,act,storms=[],chooseStorm,adult=false}){
  const info=toolInfo[tool];
  const list=storms.slice(-6).reverse();
  let page=0;
  const el=dialog(app,'바다 관측값','<div class="geo-dialog-body"></div>',(a,b,close)=>{
    if(a==='station-next'||a==='station-prev'){page+=a.endsWith('next')?1:-1;draw();return;}
    if(a==='apply-here'){close();act?.(point.lon,point.lat);}
    if(a.startsWith('follow-')){close();chooseStorm?.(Number(a.slice(7)));}
  });
  function draw(){
    let content;
    if(page===0){
      content='<h3>'+coordinate(point.lon,point.lat)+'</h3><p>'+readingText(reading)+'</p>'+
        (reading?'<p>기압 '+Math.round(reading.pressure)+' hPa · 위아래 바람 차이 '+reading.shear.toFixed(1)+' m/s</p>':'')+
        (act&&info&&tool!=='inspect'?mapButton('이 자리에 '+info.label,'apply-here',info.icon,'primary'):'');
      if(adult&&reading)content+='<p>강수 '+reading.rain.toFixed(1)+' mm/h · 상승 기류 '+reading.updraft.toFixed(1)+' m/s</p>';
    }else{
      const s=list[page-1];
      content='<h3>'+escapeHTML(s.name)+'</h3><p>'+coordinate(s.lon,s.lat)+' · '+(s.ended?'관찰 종료':'발달 중')+'</p><p>모형 중심 부근 바람 '+s.wind.toFixed(1)+' m/s · 기압 '+Math.round(s.pressure)+' hPa</p>'+(adult?'<p>'+(s.record?'관측 기록 기반':s.natural?'자연 발생':'직접 만든 씨앗')+' · 최고 '+s.peakWind.toFixed(1)+' m/s · 이동 '+s.movementSpeedKmh.toFixed(1)+' km/h<br>강풍 반경 '+Math.round(s.galeRadiusKm)+' km</p>':'')+mapButton('지도에서 찾기','follow-'+s.id,'map','primary');
    }
    el.querySelector('.geo-dialog-body').innerHTML=content+(list.length?pagerButtons('station',page,list.length+1):'');
  }
  draw();
}

