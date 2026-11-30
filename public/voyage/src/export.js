function zipFiles(files){
  const enc=new TextEncoder(),parts=[],central=[];let offset=0;
  const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?(0xedb88320^(c>>>1)):c>>>1;return c>>>0;});
  const crc=data=>{let c=0xffffffff;for(const b of data)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
  const header=n=>{const a=new Uint8Array(n),v=new DataView(a.buffer);return {a,u16:(at,x)=>v.setUint16(at,x,true),u32:(at,x)=>v.setUint32(at,x,true)};};
  for(const [filename,contents] of Object.entries(files)){
    const name=enc.encode(filename),bytes=enc.encode(contents),sum=crc(bytes),l=header(30);
    l.u32(0,0x04034b50);l.u16(4,20);l.u16(6,0x800);l.u16(12,33);l.u32(14,sum);l.u32(18,bytes.length);l.u32(22,bytes.length);l.u16(26,name.length);
    parts.push(l.a,name,bytes);const c=header(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(14,33);c.u32(16,sum);c.u32(20,bytes.length);c.u32(24,bytes.length);c.u16(28,name.length);c.u32(42,offset);central.push(c.a,name);offset+=30+name.length+bytes.length;
  }
  const length=central.reduce((n,a)=>n+a.byteLength,0),end=header(22),count=Object.keys(files).length;
  end.u32(0,0x06054b50);end.u16(8,count);end.u16(10,count);end.u32(12,length);end.u32(16,offset);
  return new Blob([...parts,...central,end.a],{type:"application/zip"});
}

function sourceFiles(data,styles,layout){
  const head='<!doctype html>\n<html lang="ko" class="voyage-only"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#18585f"><title>태풍아 불어라 · 한살이 실험실</title><link rel="stylesheet" id="typhoon-voyage-stylesheet" href="./styles.css"></head><body>';
  const paths=["src/data.js","src/atmosphere.js","src/cyclone.js","src/atlas.js","src/lessons.js","src/narrator.js","src/room.js","src/export.js","src/boot.js"];
  const closing="</"+"script>";
  const index=head+"\n"+layout+"\n"+paths.map(path=>'<script defer src="./'+path+'">'+closing).join("\n")+"\n</body></html>\n";
  return {"index.html":index,"typhoon-voyage.html":makePortable(data,styles,layout),"styles.css":styles,
    "src/data.js":"const voyageData = "+JSON.stringify(data)+";\n",
    "src/atmosphere.js":weatherField.toString()+"\n","src/cyclone.js":cycloneModel.toString()+"\n","src/atlas.js":drawAtlas.toString()+"\n",
    "src/lessons.js":lessonBook.toString()+"\n"+sectionDrawing.toString()+"\n","src/room.js":voyageApp.toString()+"\n",
    "src/export.js":[zipFiles,sourceFiles,checkModel,uiHarness,atlasHarness,makePortable].map(f=>f.toString()).join("\n\n")+"\n",
    "src/narrator.js":createKoreanNarrator.toString()+"\nwindow.badaNarrator=createKoreanNarrator(window);\n",
    "src/boot.js":bootVoyage.toString()+"\nbootVoyage(voyageData);\n",
    "docs/mission-five.md":data.docs.mission+"\n","docs/assets.md":data.docs.assets+"\n","README.md":data.docs.readme+"\n",
    "tests/check.mjs":'import fs from "node:fs";\nimport vm from "node:vm";\nconst ctx=vm.createContext({});\nfor(const file of ["data","atmosphere","cyclone","atlas","lessons","room","export"]){vm.runInContext(fs.readFileSync(new URL("../src/"+file+".js",import.meta.url),"utf8"),ctx);}\nconst result=vm.runInContext("const w=weatherField(voyageData.land);checkModel(w,cycloneModel(w),voyageData.records)",ctx);\nconst u=vm.runInContext("const m=cycloneModel(w);uiHarness(voyageApp.toString(),w,m,voyageData.records,lessonBook())",ctx);\nconst a=vm.runInContext("atlasHarness(drawAtlas.toString(),voyageData.land,w,m)",ctx);\nconsole.log(result.count+u.length+a.length+" checks passed", result.example);\n'
  };
}

function checkModel(w,m,data) {
  let count=0;const verified=[];
  function check(name,truth){if(!truth)throw Error(name);count++;verified.push(name);}
  const r=m.fresh(),a=m.compute(r),f=m.at(a,42),last=a.frames.at(-1);
  check("점진적인 발생과 소멸",["seed","organize","birth","strong","land","below","end"].every(k=>a.events.some(e=>e.key===k))&&last.ended);
  const pacific=m.compute({...m.fresh(136,15),scenario:"pacific-turn"});
  const turn=pacific.events.find(event=>event.key==="recurve"),coast=pacific.events.find(event=>event.key==="pacific");
  check("추천 태풍은 대만 동쪽에서 북동쪽으로 돌아 일본 남쪽 바다를 지남",
    turn&&coast&&turn.h<coast.h&&turn.lon>123&&turn.lon<126&&turn.lat>23&&turn.lat<27&&
    coast.wind>=17&&!pacific.frames.some(f=>f.env.land)&&pacific.frames.at(-1).lon>150);
  check("하나의 경로 위에서 성장과 약화",a.frames.at(0).wind<17&&last.peak>40&&last.wind<10&&last.km>2000);
  check("바다와 육지 판정",w.isLand(116.4,39.8)&&w.isLand(126.98,37.55)&&!w.isLand(139,16)&&!w.isLand(130,24));
  check("발생 문턱의 반올림 전 판정",m.at(a,9).born===null&&m.at(a,9.5).wind>=17);
  const cold=m.intervene(r,20,"cool",f.lon,f.lat),b=m.compute(cold),hot=m.compute(m.intervene(r,20,"warm",f.lon,f.lat));
  check("개입 시각 이전 기록 동일",a.frames.slice(0,40).every((v,i)=>JSON.stringify(v)===JSON.stringify(b.frames[i])));
  check("단일 수온 도구로 달라지는 풍속",f.wind-m.at(b,42).wind>15&&m.at(hot,42).wind>f.wind+3);
  check("구름 범위의 성장과 약화",f.radiusKm>a.frames[0].radiusKm*2&&last.radiusKm<f.radiusKm*.5&&m.at(b,42).radiusKm<f.radiusKm*.78);
  check("회전이 남으면 다시 성장",b.events.some(e=>e.key==="recover"));
  const diverted=m.compute(m.intervene(r,20,"high",f.lon+2,f.lat+2));
  check("기압계에 따른 경로 차이",w.km(m.at(diverted,72),m.at(a,72))>170);
  const e=w.surface(f.lon+.9,f.lat,42,r,f),west=w.surface(f.lon-.9,f.lat,42,r,f);
  check("북반구 중심 양옆의 반시계 바람",e.v>1&&west.v< -1);
  const south={...f,lat:-16};check("남반구 회전 부호",w.surface(south.lon+.9,-16,42,r,south).v<0);
  const far=w.surface(151,28,42,r,f);
  check("태풍 바깥의 배경 바람",Math.hypot(far.u,far.v)>1&&Math.abs(far.v-e.v)>3);
  check("적도 씨앗의 미발달",!m.compute(m.fresh(149,0)).events.some(v=>v.key==="birth"));
  check("다른 위치에서의 발생",m.compute(m.fresh(150,14)).events.some(v=>v.key==="birth"));
  check("읽기 전용 원기록과 재현",!r.actions.length&&JSON.stringify(m.compute(cold).frames)===JSON.stringify(b.frames));
  const birth=a.events.find(v=>v.key==="birth"),resume=m.fromBirth({id:"실험-5",lon:birth.lon,lat:birth.lat,wind:birth.wind});
  const same=m.at(m.compute(resume),0);
  check("기존 발생 순간 전달",resume.origin==="실험-5"&&same.wind===birth.wind&&same.lon===birth.lon&&same.lat===birth.lat&&same.born===0&&m.fromBirth({lon:150,lat:16,wind:16.99})===null);
  check("14개 공간 도구 작동",Object.keys(w.marks).length===14&&Object.keys(w.marks).every(t=>{const rr=m.intervene(r,0,t,139,16);return rr.actions[0].type===t&&Object.values(w.local(139,16,0,rr)).some((n,i)=>typeof n==="number"&&n!==Object.values(w.local(139,16,0,r))[i]);}));
  check("관측 자료의 시간과 단위",data.length===40&&new Set(data.map(r=>r.id)).size===40&&data.every(d=>d.p.every((v,i)=>(!i||v[0]>d.p[i-1][0])&&v[1]>=90&&v[1]<=200&&v[2]>=0&&v[2]<70&&(v[3]===null||v[3]>0)&&v[4]>840&&v[4]<1040)));
  const hin=data.find(x=>x.id==="2211");
  check("힌남노 결측값과 온대저기압 전환",hin.p[0][3]===null&&hin.p.at(-1)[5]===2&&hin.p.some(v=>v[3]===55&&v[4]===920));
  const khanun=data.find(r=>r.id==="2306");check("카눈의 첫 관측·결측치·마지막 관측",khanun.p[0][1]===138.1&&khanun.p[0][3]===null&&khanun.p.at(-1)[1]===124.9&&khanun.p.at(-1)[5]===2);
  const both=w.combined(150,14,42,r,[f,{...f,lon:150.8,lat:14}]),only=w.combined(150,14,42,r,[f]),single=w.surface(150,14,42,r,f);
  check("여러 소용돌이의 바람과 배경 바람 합성",Math.abs(only.u-single.u)<1e-8&&Math.hypot(both.u-only.u,both.v-only.v)>5);
  return {count,verified,example:{born:birth.h,peak:last.peak,peakAt:last.peakAt,end:last.h,kilometres:last.km,windAt42:f.wind,coolAt42:m.at(b,42).wind,warmAt42:m.at(hot,42).wind}};
}

function uiHarness(appFn,w,m,records,lessons){
 const nodes=new Map(),listeners={};let doc,root,keyboardFocus;const dataAttrs=(q,key)=>q.match(new RegExp('data-'+key+'="([^"]+)"'))?.[1]??"";
 const n=(name,act)=>{if(nodes.has(name))return nodes.get(name);const z={name,dataset:{act},textContent:"",innerHTML:"",attrs:{},hidden:false,isConnected:true,disabled:false,value:"0",inert:false,events:{},setAttribute(k,v){this.attrs[k]=v;},focus(){keyboardFocus=this;doc.activeElement=this;},addEventListener(k,cb){this.events[k]=cb;},querySelector(q){return find(q);},getBoundingClientRect(){return {width:390,height:280,left:0,top:0};}};nodes.set(name,z);return z;};
 const find=q=>{if(q.startsWith("[data-out"))return n("out/"+dataAttrs(q,"out"));if(q.startsWith("[data-act"))return n("act/"+dataAttrs(q,"act"),dataAttrs(q,"act"));if(q.startsWith("[data-range"))return n("range");if(q.startsWith("[data-slot"))return n("slot/"+dataAttrs(q,"slot"));return n(q);};
 root={dispatchEvent(e){root.lastEvent=e;},querySelector:find,querySelectorAll(q){if(q===".routes button")return ["watch","mine","observed"].map(s=>find('[data-act="'+s+'"]'));return [];},addEventListener(k,a){listeners[k]=a;},isConnected:true};
 const saved=new Map();
 doc={addEventListener(){},activeElement:null,hidden:false};const win={CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail;}},localStorage:{getItem(key){return saved.get(key)??null;},setItem(key,value){saved.set(key,value);}},addEventListener(){}};
 for(const selector of [".lab",".routes",".sea",".sheet",".header-actions"]){
   const node=find(selector),classes=new Set();
   node.classList={contains:k=>classes.has(k),add:k=>classes.add(k),toggle(k,on){if(on)classes.add(k);else classes.delete(k);}};
 }
 const routes=find(".routes"),milestones=find(".voyage-milestones");
 milestones.children=Array.from({length:4},(_,i)=>n("milestone/"+i));
 let hasMilestones=false;
 routes.insertAdjacentHTML=()=>{hasMilestones=true;};
 routes.querySelector=()=>hasMilestones?milestones:null;
 find(".lab").children=[".brand",".routes",".sea",".insight",".clock",".actions",".sheet"].map(find);
 find(".lab").append=child=>{child.inMap=false;};
 find(".sea").append=child=>{child.inMap=true;};
 const fakeAtlas=(c)=>({fit(){},center(){},set(data){root[c.name===".map-a"?"mapA":"map"]=data;},goTo(){},readCamera(){return {lon:137,lat:22,scale:52};},setCamera(){},sleep(){if(c.name===".map-a")root.mapA=null;},zoom(){},destroy(){}});
 const app=new Function("window","document","requestAnimationFrame","return ("+appFn+")")(win,doc,()=>0)(root,[],records,w,m,fakeAtlas,lessons,()=>{},()=>{});
 const click=(id)=>{const node=find('[data-act="'+id+'"]');listeners.click({target:{closest:()=>node}});};
 const checkpoints=[];const ok=(k,v)=>{if(!v)throw new Error(k);checkpoints.push(k);};
 ok("튜토리얼 자동 시작",app.inspect().playing&&app.mode()==="watch");
 for(let i=0;i<11;i++)click("jump");ok("발생부터 소멸까지 구경",root.map.frame.ended&&find('x')&&app.inspect().guide===11);
 click("action4");ok("건너뛰기 후 빈 바다",app.mode()==="mine"&&root.map.empty===true&&!app.inspect().hasSeed&&find('[data-range="time"]').disabled);
 click("observed");ok("실제 태풍은 첫 태풍 관측 시각에 구름과 바람을 표시",!find('[data-range="time"]').disabled&&root.map.kind==="history"&&root.map.frame.stage===1&&root.map.moving&&root.map.wind);
 const first=root.map.track.length;click("jump");ok("다음 시각으로 실제 관측 이동",root.map.track.length===first+1);
 const initial=find('[data-out="mapTitle"]').textContent;
 click("action3");const other=find('[data-out="mapTitle"]').textContent;
 click("mine");click("observed");ok("무작위 태풍은 직전 기록을 반복하지 않음",initial!==other&&find('[data-out="mapTitle"]').textContent!==other);
 click("action4");click("records");click("record/0314");ok("목록에서 지정한 태풍 선택",find('[data-out="mapTitle"]').textContent.includes("매미"));
 click("mine");click("play");click("placeAhead");ok("사용자 씨앗",app.inspect().hasSeed&&root.map.frame.lon===139);
 for(let i=0;i<4;i++)click("jump");click("action4");click("makeBranch");
 click("action3");click("tool/cool");click("placeAhead");const fork=app.inspect();ok("A 보존과 B 공간 개입",fork.base.actions.length===0&&fork.run.actions.length===1&&fork.run.actions[0].h===24);
 click("jump");click("jump");ok("독립 지도에 같은 시각의 A/B 경로",root.mapA.track.length===root.map.track.length&&root.mapA.h===root.map.h&&root.map.reference===null);
 click("menu");click("missions");click("mission/0");for(let i=0;i<4;i++){if(i)click("mission/"+i);click("choice/1");click("lessonQuiz");click("choice/"+lessons[i].ok);};ok("앞 네 미션 비교·정답·도장",app.inspect().medal.slice(0,4).every(Boolean));click("mission/4");
 const range=find('[data-range="time"]');range.value=range.max;range.events.input();click("action4");click("grade");ok("내 비교로 만든 마지막 질문",find('[data-out="sheetTitle"]').textContent.includes("어느 쪽"));
 click("gradeGuess/yes");ok("소멸을 보고 마지막 도장",app.inspect().medal[4]&&root.lastEvent?.type==="voyage-complete"&&root.lastEvent.detail.peak>=17);
 click("close");click("observed");click("action4");click("records");click("record/2211");click("action4");click("histBranchAsk");click("historicBranch");
 ok("관측점에서 별도 모형 분기",app.mode()==="mine"&&app.inspect().run.origin==="2211"&&root.map.frame.wind===18&&root.map.frame.lon===149.5);
 click("action4");click("close");click("action3");click("fleet");click("addSeed");click("placeHere");
 ok("기존 태풍과 추가 씨앗 동시 추적",root.map.hasFleet&&root.map.companions.length===1&&app.inspect().seeds.length===1&&root.map.frame.lon===149.5&&root.map.companions[0].frame.lon===151);
 click("jump");ok("새 씨앗도 실제로 이동",root.map.companions[0].frame.lon!==151&&root.map.companions[0].track.length>1);
 click("action3");click("fleet");click("addSeed");click("placeAhead");ok("다른 시각에 세 번째 씨앗",root.map.companions.length===2);
 range.value="0";range.events.input();ok("생기기 전 씨앗 숨기기",root.map.companions.length===1);
 click("action3");click("tool/inspect");click("placeAhead");ok("지점 바람의 방향과 속력",find('[data-out="say"]').textContent.includes("쪽으로"));
 click("observed");click("record/2306");click("action4");click("profile");click("profilePeak");ok("카눈 최대풍속 시각 되짚기",find('[data-slot="body"]').innerHTML.includes("m/s")&&Number(range.value)>0);
 click("profileMap");ok("그래프에서 원래 관측 위치로 이동",root.map.frame.wind===Math.max(...records.find(r=>r.id==="2306").p.map(p=>p[3]??0)));
 click("schoolMission");click("play");click("jump");
 ok("안내 미션에서 실제 모형 발생까지 관찰",root.map.frame.born===app.inspect().h&&root.map.frame.wind>=17);
 const birthHour=app.inspect().h;
 click("schoolObserved");ok("미션에서도 실제 태풍 열기",root.map.kind==="history"&&root.map.frame.stage===1);
 click("schoolMission");ok("실제 태풍 뒤 미션 단계 이어하기",app.mode()==="mine"&&app.inspect().h===birthHour&&root.map.frame.born===birthHour);
 click("play");
 ok("조건 선택이 지도를 가리지 않는 카드",find(".sheet").inMap&&find(".sheet").attrs["aria-modal"]==="false"&&!find(".sea").inert);
 click("applyLevers");click("jump");
 ok("안내 미션에서 한 조건만 비교하고 소멸까지 관찰",app.inspect().base.actions.length===0&&app.inspect().run.actions.length===1&&root.map.frame.ended);
 click("experimentStep");
 ok("비교 질문의 시각에 두 태풍 표시",find(".sheet").inMap&&!range.disabled&&root.mapA.frame.h===root.map.frame.h&&!root.map.frame.ended);
 click("mapMode");click("windA");ok("A 풍장으로 전환해도 B 경로 유지",root.map.windField==="A"&&root.map.referenceRun===app.inspect().base&&root.map.track.length>0);
 click("schoolGuess/no");
 ok("풍속을 비교하고 틀린 답 다시 시도",find('[data-slot="body"]').innerHTML.includes("숫자가 작을수록"));
 click("schoolGuess/yes");
 ok("안내 미션도 완료 이벤트와 도장을 남김",root.lastEvent.type==="voyage-complete"&&app.inspect().medal[4]);
 click("conditions");click("editSea/A");click("lever/0/warm");click("editSea/B");click("lever/1/shear");click("applyLevers");
 ok("A와 B를 같은 시각과 위치에서 각각 조작",app.inspect().base.actions[0].type==="warm"&&app.inspect().run.actions.length===2&&app.inspect().run.actions.some(a=>a.type==="shear")&&root.mapA.h===root.map.h&&app.inspect().playing);
 click("conditions");click("editSea/B");click("lever/0/");click("lever/1/");click("applyLevers");
 ok("B 기본 조건을 선택하면 레버를 되돌릴 수 있음",app.inspect().base.actions[0].type==="warm"&&app.inspect().run.actions.length===0);
 click("restartExperiment");click("resetExperiment");
 ok("처음부터 재시작해도 관찰 도장 유지",!app.inspect().hasSeed&&app.inspect().h===0&&app.inspect().medal[4]&&!root.mapA);
 return checkpoints;
}

function atlasHarness(mapFn,land,w,m){
  const tests=[];const model=m.compute(m.fresh());const field=(e)=>({kind:"model",h:e.h,run:m.fresh(),frame:e,track:model.frames.slice(0,Math.round(e.h*2)+1),empty:false,reference:null,pin:null,moving:true,wind:true,layer:"temp",revision:0});
  for(const [width,height] of [[320,180],[390,280],[620,220],[768,500],[1024,500]]){
    let drawCount=0,strokes=0,ellipses=0,received=null,fn=null,visible=true;
    const gradient={addColorStop(){}};const list={};const ctx=new Proxy({measureText(s){return {width:s.length*9};},createRadialGradient(){return gradient;},setLineDash(){},stroke(){strokes++;}},{get(obj,p){if(p in obj)return obj[p];return (...args)=>{if(args.some(x=>typeof x==="number"&&!Number.isFinite(x)))throw Error("invalid canvas number "+String(p));drawCount++;if(p==="ellipse")ellipses++;};}});
    const cv=()=>({width:0,height:0,actual:true,getContext:()=>ctx,getBoundingClientRect:()=>({width,height,left:0,top:0}),addEventListener:(n,f)=>{list[n]=f;},setPointerCapture(){}});
    const c=cv(),doc={hidden:false,createElement:cv,addEventListener(){}};
    const win={devicePixelRatio:2,matchMedia:()=>({matches:false})};
    const ctor=new Function("window","document","requestAnimationFrame","cancelAnimationFrame","ResizeObserver","return ("+mapFn+")")(win,doc,f=>{fn=f;return 1;},()=>{},undefined);
    const map=ctor(c,land,w,p=>{received=p;},()=>{visible=false;});map.fit(model.frames);map.set(field(m.at(model,0)));if(fn)fn(120);
    map.set(field(m.at(model,42)));map.set({...field(m.at(model,42)),moving:false});const before=strokes;
    const track=[{lon:128,lat:32,wind:35,stage:1},{lon:135,lat:44,wind:null,stage:2}];
    map.fit(track);
    const history={kind:"history",h:0,revision:1,all:track,frame:track[0],track:[track[0]],run:m.fresh(),wind:true};
    const beforeCloud=ellipses;
    map.set({...history,moving:true});
    const prevStrokes=strokes;
    for(let i=1;i<=6;i++)fn(200+i*16);
    if(ellipses-beforeCloud<28||strokes-prevStrokes<60)throw Error("observed cloud bands and wind trails");
    map.set({...history,frame:track[1],track,moving:false});
    list.pointerdown({pointerId:1,clientX:width/2,clientY:height/2});list.pointerup({pointerId:1,clientX:width/2,clientY:height/2});
    if(!received||!Number.isFinite(received.lon)||!Number.isFinite(received.lat)||drawCount<20||before<10)throw Error("map input/render");
    const orig=map.readCamera().scale;map.zoom(.75);if(visible||map.readCamera().scale>=orig)throw Error("map zoom");
    map.destroy();tests.push(width+"px 지도 그리기와 입력");
  }
  return tests;
}

function makePortable(data,styles,layout){
  const close="</"+"script>";const js=[createKoreanNarrator,weatherField,cycloneModel,drawAtlas,lessonBook,sectionDrawing,voyageApp,zipFiles,sourceFiles,checkModel,uiHarness,atlasHarness,makePortable,bootVoyage].map(f=>f.toString()).join("\n\n");
  const encoded=JSON.stringify(data).replace(/</g,"\\u003c");
  return '<!doctype html><html lang="ko" class="voyage-only"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>태풍아 불어라 · 태풍의 한살이</title><style id="typhoon-voyage-style">'+styles+'</style></head><body>'+layout+'\n<script>(function(){\n'+js+'\nwindow.badaNarrator=createKoreanNarrator(window);\nbootVoyage('+encoded+');\n})();'+close+'</body></html>';
}

