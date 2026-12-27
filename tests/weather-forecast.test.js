import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

// Run the exact offline model shipped to a phone. There is no second data set.
const page = readFileSync(new URL('../public/weather-forecast/index.html', import.meta.url), 'utf8');
const [, source] = page.match(/<script id="weather-model">([\s\S]*?)<\/script>/);
const Weather = runInNewContext(source + '\nWeather');
const { keys, make, W, H, compare, dist } = Weather;
const edge = ({x,y}) => x===0 || x===W || y===0 || y===H;
function seeded(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

for (const key of keys) {
  test('Weather map / ' + key + ' / 20 distributions agree with their answer keys', () => {
    const rng = seeded(9357 + keys.indexOf(key));
    const readings = new Set();
    for (let i = 0; i < 20; i++) {
      const f = make(key,rng);
      readings.add(f.sites.map(s => Math.round(s.p)).join(','));
      assert.equal(f.abc.length, 3);
      const temps = key==='cyclone' || key==='rain';
      const low = key==='typhoon' || key==='trough';
      const choices = f.abc.map(s => temps ? s.t : Math.round(s.p));
      const right = (low ? Math.min : Math.max)(...choices);
      assert.equal(choices.filter(v => v===right).length, 1, 'ambiguous observation');
      assert.ok(f.sites.filter(o => o.anchor).length >= 3);
      for (const o of f.sites) {
        assert.equal(o.p, f.p(o.x,o.y));
        if (o.anchor) assert.equal(Math.round(o.p), f.target);
      }
      const levels = [...new Set(f.lines.map(line => line.level))];
      assert.equal(levels[0] % 4, 0);
      for (let j=1; j<levels.length; j++) assert.equal(levels[j]-levels[j-1], 4);
      for (const line of f.lines) {
        const p = line.points;
        if (line.closed) assert.equal(dist(p[0],p.at(-1)), 0);
        else assert.ok(edge(p[0]) && edge(p.at(-1)), 'open contour must reach map edges');
        for (const q of p) {
          assert.ok(Math.abs(f.p(q.x,q.y)-line.level)<.02, 'contour exceeds interpolation tolerance');
        }
      }
      assert.equal(f.goal.closed, ['high','cyclone','typhoon'].includes(key));
      for (const {type,x,y} of f.centers) {
        const sign = type==='H' ? 1 : -1;
        for (const [dx,dy] of [[0,30],[30,0],[-30,0],[0,-30]]) {
          assert.ok(sign*(f.p(x,y)-f.p(x+dx,y+dy))>0);
        }
      }
      if (key==='trough') {
        assert.ok(f.lines.every(l => !l.closed));
        for (const {x,y} of f.features[0].points) {
          assert.ok(f.p(x,y)<Math.min(f.p(x-80,y),f.p(x+80,y)));
        }
      }
      if (key==='rain') {
        for (const {x,y} of f.features[0].points) {
          assert.ok(f.measure({x,y:y-70}).t < f.measure({x,y:y+70}).t);
        }
      }
      if (key==='winter') {
        assert.ok(f.p(180,240)>f.p(770,240));
        const flow = f.measure({x:440,y:334}).wind;
        assert.ok(flow>0 && flow<Math.PI/2, 'winter flow should be southeastward');
      }
    }
    assert.equal(readings.size,20);
  });
}

test('Weather map / tracing accepts either direction but rejects blanks, fragments and scribbles', () => {
  for (const key of keys) {
    const f = make(key,seeded(2712));
    for (const {points} of [f.goal,...f.features]) {
      assert.ok(compare(points,[{points}]).ok);
      assert.ok(compare(points,[{points:points.slice().reverse()}]).ok);
      assert.ok(!compare(points,[]).ok);
      assert.ok(!compare(points,[{points:points.slice(0,8)}]).ok);
      assert.ok(!compare(points,[{points:[{x:0,y:0},{x:W,y:H},{x:W,y:0}]}]).ok);
    }
  }
});

test('Playground / moving centres preserves extrema and all pressure labels', () => {
  for (const [high,low] of [
    [{x:102,y:433},{x:726,y:210}],
    [{x:408,y:388},{x:700,y:492}],
    [{x:438,y:101},{x:453,y:525}],
  ]) {
    for (const diff of [12,20,28,36]) {
      const m = Weather.windModel(high,low,diff);
      assert.equal(m.p(high.x,high.y)-m.p(low.x,low.y),diff);
      assert.ok(m.wind(high.x,high.y).power < .0001);
      assert.ok(m.wind(low.x,low.y).power < .0001);
      for (const {level,points} of m.lines) {
        assert.equal(level%4,0);
        assert.ok(points.every(p=>Math.abs(m.p(p.x,p.y)-level)<.03));
      }
    }
  }
});

test('Playground / pressure, flow reversal and calm city missions are attainable', () => {
  const city = Weather.seoul;
  const west = {x:170,y:395};
  const east = {x:682,y:2*city.y-395};
  const weak = Weather.windModel(west,east,12).local;
  const strong = Weather.windModel(west,east,28).local;
  assert.ok(weak.power<.085 && strong.power>=.085);
  assert.equal(strong.from,'북서');
  const reversed = Weather.windModel(east,west,28).local;
  assert.equal(reversed.from,'남동');
  assert.ok(Math.abs(strong.u+reversed.u)+Math.abs(strong.v+reversed.v)<1e-8);
  assert.ok(Weather.windModel(city,west,28).local.power < .015);
});

test('Playground / cloud forms before rain and the wet slope follows the wind', () => {
  const {cloudModel} = Weather;
  assert.equal(cloudModel(35,55,1).sky,'맑음');
  assert.equal(cloudModel(55,60,1).sky,'구름');
  assert.equal(cloudModel(90,60,1).sky,'비');
  assert.equal(cloudModel(90,60,1).side,'왼쪽');
  assert.equal(cloudModel(90,60,-1).side,'오른쪽');
  for(let h=15;h<=95;h+=5) for(let water=5;water<=95;water+=5){
    const m=cloudModel(water,h,1);
    assert.ok(m.cloud>=0 && m.cloud<=1 && m.rain>=0 && m.rain<=1);
    assert.ok(!m.rain || m.cloud>0);
    assert.ok(m.rain>=cloudModel(water-5,h,1).rain);
    assert.ok(m.rain>=cloudModel(water,h-5,1).rain);
  }
});

test('Newsroom / motion and 4 hPa contours agree at all three observation times', () => {
  const { cities, broadcast } = Weather;
  assert.equal(cities.length,8);
  for (let i=0; i<cities.length; i++) {
    const frames=[0,1,4].map(step=>broadcast(i,step));
    const [am,pm,next]=frames;
    for (const axis of ['x','y']) {
      for (const part of ['centre','band']) {
        const advance=pm[part][axis]-am[part][axis];
        assert.ok(Math.abs(next[part][axis]-pm[part][axis]-3*advance)<1e-6);
      }
    }
    for (const f of frames) {
      assert.equal(f.pressure,Math.round(f.p(f.site.x,f.site.y)));
      assert.ok(f.lines.length>=3);
      for (const l of f.lines) {
        assert.equal(l.level%4,0);
        assert.ok(l.points.every(p=>Math.abs(f.p(p.x,p.y)-l.level)<.02));
      }
    }
  }
});

test('Newsroom / the next-day observation follows the moving footprints and air column', () => {
  const expected=['rain','clear','snow','cloudy','rain','cloudy','clear','snow'];
  for (const [i,sky] of expected.entries()) {
    const f=Weather.broadcast(i,4);
    const d=Math.hypot((f.site.x-f.band.x)/115,(f.site.y-f.band.y)/78);
    assert.equal(f.sky,sky);
    if (sky==='clear') assert.ok(f.high);
    if (sky==='cloudy') assert.ok(!f.high && d>1 && d<1.77);
    if (sky==='rain') assert.ok(!f.high && d<1 && f.temp>0);
    if (sky==='snow') assert.ok(!f.high && d<1 && f.temp<0);
  }
});

// Case order is also the key for previously earned stamps.
const cases = [
  // city, season, illustrative month, temperature, three original pressure readings
  ['서울','봄',4,12,[1012,1011,1002]],
  ['대구','가을',10,17,[1014,1016,1024]],
  ['강릉','겨울',1,-4,[1012,1010,1002]],
  ['부산','여름',7,24,[1013,1012,1007]],
  ['제주','여름',8,25,[1011,1009,1001]],
  ['전주','겨울',12,-2,[1013,1012,1008]],
  ['인천','봄',5,15,[1014,1016,1023]],
  ['대전','겨울',1,-5,[1012,1011,1002]],
];

test('Newsroom / all three frames keep the case month and original readings', () => {
  for (const [i,[city,season,month,temp,pressures]] of cases.entries()) {
    for (const [n,step] of [0,1,4].entries()) {
      const f=Weather.broadcast(i,step);
      assert.deepEqual([f.city,f.season,f.month,f.temp,f.pressure],
        [city,season,month,temp,pressures[n]]);
    }
  }
});

// Execute the inline Studio and its click handler without a browser or speech engine.
// Stub browser services and DOM sinks. Layout needs a browser check.
function openStudio(speechSynthesis) {
  const noop=()=>{};
  const ctx=new Proxy({}, {get:()=>noop});
  const nodes=new Map();
  const $=id=>{
    if (!nodes.has(id)) {
      assert.ok(page.includes('id="'+id+'"'),id);
      nodes.set(id,{
        dataset:{}, getContext:()=>ctx, close:noop,
        setAttribute(k,v){this[k]=v;}, querySelector:()=>({}), querySelectorAll:()=>[],
      });
    }
    return nodes.get(id);
  };
  let click;
  class SpeechSynthesisUtterance { constructor(text){this.text=text;} }
  const studio=page.match(/const Studio=\(\(\)=>\{[\s\S]*?\n\}\)\(\);/)[0];
  const app=runInNewContext(studio+'\nStudio',{
    Weather, W, H, point:Weather.point, $, coast:{}, Path2D:class {},
    window:{addEventListener:noop,speechSynthesis,SpeechSynthesisUtterance},
    speechSynthesis, SpeechSynthesisUtterance,
    document:{addEventListener(type,fn){if(type==='click')click=fn;}},
    setTimeout:noop, clearTimeout:noop, icon:()=>'', pressed:()=>'', note:()=>'',
    modal(title,html){$('modalBody').innerHTML=html;},
  });
  app.open();
  function cast(op) {
    const panel=op.startsWith('city-')?'modalBody':/^(time-|town|map)/.test(op)?'timeline':'news';
    assert.ok($(panel).innerHTML.includes('data-cast="'+op+'"'),op);
    click({target:{closest:()=>({dataset:{cast:op}})}});
  }
  return {$,cast};
}

test('Newsroom / selection, maps, script, captions and results follow the same case', () => {
  const {$,cast}=openStudio();
  assert.match(page, /모의 방송\s*<small>실제 예보 아님<\/small>/);
  for (const [i,[city,season,month]] of cases.entries()) {
    const label=city+' · '+season+' '+month+'월';
    const intro=city+'의 '+season+', '+month+'월 모의 예보입니다.';
    const sky=Weather.broadcast(i,4).sky;
    $('towns').onclick();
    assert.ok($('modalBody').innerHTML.includes('실제 예보가 아닌 모의 방송'));
    assert.ok($('modalBody').innerHTML.includes(label));
    cast('city-'+i);
    assert.equal($('castCase').textContent,label);
    assert.ok($('towns')['aria-label'].includes(label));
    for (const [op,time] of [['time-0','오늘 오전 9시'],['time-1','오늘 오후 3시']]) {
      cast(op);
      assert.ok($('chart')['aria-label'].includes('모의 일기도 · '+label+' · '+time));
    }
    cast('sky-'+sky);
    cast('reason');
    assert.ok($('news').innerHTML.includes(label));
    cast('why-'+sky);
    cast('rehearse');
    assert.ok($('news').innerHTML.includes(intro));
    cast('air');
    assert.equal($('strap').textContent,intro);
    cast('stop');
    cast('done');
    assert.equal($('strap').textContent,label+' 모의 관측 결과');
    assert.ok($('news').innerHTML.includes('방송 도장을 받았어요'));
    cast('map');
    assert.ok($('chart')['aria-label'].includes(label+' · 내일 오전 9시'));
    cast('town');
    assert.equal($('castCase').textContent,label);
    $('towns').onclick();
    assert.ok($('modalBody').innerHTML.includes(label+' ✓'));
  }
});

test('Newsroom / narration, wrong answer, retry and next city keep the right month', () => {
  const spoken=[];
  const {$,cast}=openStudio({
    getVoices:()=>[{localService:true,lang:'ko-KR'}],
    speak(utterance){spoken.push(utterance.text);utterance.onend();},
    cancel(){},
  });
  $('towns').onclick();
  cast('city-5');
  for (const answer of ['snow','cloudy']) {
    cast('sky-'+answer);
    cast('reason');
    cast('why-'+answer);
    cast('rehearse');
    if (answer==='snow') {
      cast('audio');
      assert.equal(spoken[0],'전주의 겨울, 12월 모의 예보입니다.');
      assert.ok(spoken[1].includes('영하 2도'));
      cast('result');
      assert.equal($('total').textContent,'0/8');
      assert.equal($('strap').textContent,'전주 · 겨울 12월 모의 관측 결과');
      cast('retry');
      assert.equal($('castCase').textContent,'전주 · 겨울 12월');
    } else {
      cast('done');
      assert.equal($('total').textContent,'1/8');
      cast('next');
      assert.equal($('castCase').textContent,'인천 · 봄 5월');
      assert.ok($('chart')['aria-label'].includes('인천 · 봄 5월'));
    }
  }
});
