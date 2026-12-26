import {btn,icon,escapeHTML} from '../ui/dom.js';
import {createWeatherMap} from '../map/weather-map.js';
import {coordinate} from './tools.js';
export const mapButton=(label,id,symbol='',kind='soft')=>btn(label,id,{kind,symbol});
export function mapScreen(app,{mode,title,kicker,toolbar,onPoint,onNavigate,modes=""}){
  const main=app.main;
  main.innerHTML=`<section class="geo-screen" data-geo="${mode}">
    <div class="geo-heading"><div><span class="geo-kicker">${escapeHTML(kicker)}</span><h1 tabindex="-1">${escapeHTML(title)}</h1></div>${modes}<div class="geo-top-actions"></div></div>
    <div class="geo-chart"><canvas class="ocean-atlas" role="img" aria-label="바람과 태풍의 이동 경로" tabindex="0"></canvas>
      <div class="geo-map-tag"><i></i><span></span></div>
      <div class="geo-navigation">${mapButton('＋','geo-zoom-in') + mapButton('−','geo-zoom-out') + btn('','geo-center',{symbol:'compass',attrs:'aria-label="중심으로" title="중심으로"'})}</div>
      <div class="geo-key"></div></div>
    <div class="geo-observation"><div class="geo-reading"></div><button class="geo-detail" data-action="geo-info">${icon('notebook',17)} 관측값</button></div>
    <div class="geo-extra"></div><div class="geo-toolbar">${toolbar}</div>
  </section>`;
  const chart=main.querySelector('.geo-chart'), canvas=chart.querySelector('canvas');
  const $=sel=>main.querySelector(sel);
  const map=createWeatherMap(canvas,{onPoint,onNavigate,reduced:()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false});
  const zoomIn=$('[data-action="geo-zoom-in"]'),zoomOut=$('[data-action="geo-zoom-out"]');
  zoomIn.setAttribute('aria-label','지도 확대');zoomOut.setAttribute('aria-label','지도 축소');
  function write(selector,text){
    const node=$(selector);
    if(node.textContent!==text)node.textContent=text;
  }
  return {map,$,top(html){$('.geo-top-actions').innerHTML=html;},tag(text){write('.geo-map-tag span',text);},key(text){write('.geo-key',text);},
    summary(text){if($('.geo-reading').textContent===text)return;write('.geo-reading',text);canvas.setAttribute('aria-label',title+' 지도. '+text);},
    time(text){const b=$('[data-time]');if(b)b.textContent=text;},
    play(on){const b=$('[data-action="geo-play"]');if(b&&b.getAttribute('aria-pressed')!==String(on)){b.innerHTML=icon(on?'pause':'play',18)+(on?'멈춤':'재생');b.setAttribute('aria-pressed',String(on));}},
    nav(a,home){if(a==='geo-zoom-in'){map.zoom(1.5);return true;}if(a==='geo-zoom-out'){map.zoom(1/1.5);return true;}if(a==='geo-center'){home();return true;}return false;},
    end(){map.destroy();}};
}
export function readingText(f){
  if(!f)return '지도를 누르면 이곳의 바람과 바다를 읽을 수 있어.';
  return (f.land?'육지':'수온 '+f.temp.toFixed(1)+'°C')+' · 습도 '+Math.round(f.humidity)+'% · 바람 '+(f.direction?f.direction+' ':'')+f.wind.toFixed(1)+' m/s';
}
export function positionText(p){return coordinate(p.lon,p.lat);}
export function pagerButtons(prefix,index,total){
  return '<div class="geo-pager">'+btn('이전',prefix+'-prev',{disabled:index===0})+'<span>'+(index+1)+' / '+total+'</span>'+btn('다음',prefix+'-next',{disabled:index>=total-1})+'</div>';
}

