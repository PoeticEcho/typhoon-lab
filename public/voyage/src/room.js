function voyageApp(root,land,records,w,m,makeMap,lessons,section,downloadSource) {
  const $=q=>root.querySelector(q),all=q=>[...root.querySelectorAll(q)],out=k=>$('[data-out="'+k+'"]');
  const btn=(act,label,extra="")=>'<button type="button" data-act="'+act+'" '+extra+'>'+label+'</button>';
  const tile=(act,label,help="",extra="")=>'<button type="button" class="tile" data-act="'+act+'" '+extra+'><span>'+label+'</span>'+(help?'<small>'+help+'</small>':"")+'</button>';
  const link=(url,title)=>'<a class="link" href="'+url+'" target="_blank" rel="noopener noreferrer">'+title+'</a>';
  const num=v=>Number.isInteger(v)?String(v):v.toFixed(1);
  const clock=hours=>{
    const minutes=Math.round(hours*60);
    return String(Math.floor(minutes/60)).padStart(2,"0")+"시 "+String(minutes%60).padStart(2,"0")+"분";
  };
  const windText=v=>v==null?"미기록":v>16.94&&v<17?"17 미만":v.toFixed(1);
  const coords=p=>Math.abs(p.lat).toFixed(1)+"°"+(p.lat<0?"S":"N")+" · "+(p.lon>180?(360-p.lon).toFixed(1)+"°W":p.lon.toFixed(1)+"°E");
  const date=t=>new Date((t+9)*36e5).toISOString().slice(5,16).replace("T"," ")+" KST";
  const limit=(n,l,h)=>Math.max(l,Math.min(h,n));
  const layers={temp:["바다 온도","푸른 바다 · 서늘함　살구색 · 따뜻함"],water:["공기 속 물기","황토색 · 건조　푸른색 · 촉촉함"],shear:["위아래 바람 차이","연두 · 작음　보라 · 큼"],pressure:["기압","파랑 · 낮음　모래색 · 높음"],base:["기본 지도","실선 · 중심이 지나온 길"]};
  const explanations={warm:"바닷물의 온도를 올려.",cool:"수증기를 공급하는 바다를 식혀.",moist:"구름 주변 공기에 물기를 더해.",dry:"마른 공기가 구름 안으로 섞여.",calm:"위·아래층의 바람 차이를 줄여.",shear:"위·아래층의 바람 차이를 키워.",high:"주변의 큰 바람길을 휘게 해.",low:"기압을 낮추고 주변 바람길을 바꿔.",rise:"공기가 위로 올라가게 도와.",sink:"공기가 내려오며 구름이 자라기 어려워.",warmAir:"아래쪽 공기가 떠오르기 쉬워져.",coldAir:"아래쪽 공기를 식혀.",unstable:"작은 구름이 위로 솟기 쉬워.",stable:"공기가 위로 움직이기 어려워."};
  let mode="watch",h=0,playing=true,playingBefore=false,speed=3,layer="temp",showWind=true,tool="seed",pin=null,msg="",version=0,dialog="",pageNo=0,previousFocus=null;
  let run=m.fresh(),result=m.compute(run),base=null,alt=null,hasSeed=false,chosenSeed=false,variant=0;
  const historyAir=m.fresh();
  let nowRecord=null,observedPoints=[],histElapsed=0;
  let seeds=[],fleet=[],placingExtra=false;
  let school=null, schoolEntry=false;
  const schoolKey="bada-voyage-school-1";
  const schoolSteps=["seed","birth","weather","ending","answer","done"];
  const pacificSeed={lon:136,lat:15};
  const pacificCoasts=[{lon:119,lat:13},{lon:128,lat:39},{lon:144,lat:40}];
  const weatherLevers=[
    {name:"수온", icon:"◉", options:[["warm","따뜻한 바다"],["cool","찬 바다"]]},
    {name:"위아래 바람 차이", icon:"⇄", options:[["calm","작은 바람 차이"],["shear","큰 바람 차이"]]},
    {name:"공기 속 물기", icon:"♧", options:[["moist","촉촉한 공기"],["dry","건조한 공기"]]}
  ];
  const leverNames=Object.fromEntries(weatherLevers.flatMap(row=>row.options));
  const hudPanels=new Set(["conditions","experimentReset","schoolAnswer","schoolStamp","schoolFree","compare","tools","place","grade","profile","ending","fleet","reseed"]);
  let hud=false,windField="B",splitMaps=true,pair=null,draft=null,editSide="B";
  function rebuildFleet(){fleet=seeds.map(seed=>({seed,result:m.compute({...m.fresh(seed.lon,seed.lat,run.variant,run.season),offset:seed.hour,actions:run.actions.map(a=>({...a,h:a.h-seed.hour}))})}));}
  function fleetAt(hour){return fleet.map((item,i)=>({...item,id:i+2})).filter(item=>item.seed.hour<=hour).map(({seed,result:rr,id})=>{const time=hour-seed.hour;return {id,frame:m.at(rr,time),track:rr.frames.slice(0,Math.round(time/m.STEP)+1)};});}
  function lastHour(){return Math.max(result.end,alt?.end??0,...fleet.map(item=>item.seed.hour+item.result.end));}
  let storyIndex=0,storySec=0,storyRun=m.fresh(),story=m.compute(storyRun),homeCamera=true,mineH=0;
  let medal=[false,false,false,false,false],lessonId=0,choice=0,seen=0,quiz=false,lessonMsg="";
  const startKey="bada-voyage-journey-2"; const pagesize=4;
  const fields=[["warm","cool","moist","dry"],["calm","shear","high","low"],["rise","sink","warmAir","coldAir"],["unstable","stable","seed","inspect"]];
  const guide=[
    ["구름 씨앗","바다야, 왜 내 아래에서 물방울 친구들이 올라오는 것 같지?",0,5.9],
    ["바다","따뜻한 물에서 보이지 않는 수증기가 더 많이 올라가. 첫 번째 힌트야.",2,6.5],
    ["구름 씨앗","촉촉한 공기가 올라가 식으니 구름방울이 생겨. 이때 나온 열도 나를 키워!",4.5,6.8],
    ["바다","여긴 적도에서 떨어진 북쪽 바다야. 하늘에서 보면 바람이 중심을 향해 시계 반대 방향으로 돌아.",6,6.5],
    ["구름 씨앗","위쪽과 아래쪽 바람이 비슷해서 내 구름이 중심에서 멀리 밀려나지 않았어.",8,6.8],
    ["바다","구름이 한곳에서 계속 돌고 바람이 초속 17m에 닿았어. 이제 태풍이야!",story.events.find(e=>e.key==="birth")?.h??10,7.2],
    ["구름 씨앗","내 주위를 도는 바람이 보여? 내가 통째로 가는 길은 뒤에 남은 굵은 선이야.",24,6.8],
    ["바다","따뜻하고 촉촉한 바다를 더 지나왔어. 바람의 세기가 처음보다 얼마나 커졌을까?",story.frames.at(-1).peakAt,6.2],
    ["구름 씨앗","앞바다가 달라졌어. 내 바람이 가장 셌던 순간을 시간 막대로 다시 찾을 수 있어.",story.events.find(e=>e.key==="weaker")?.h??62,6.5],
    ["바다","육지에 닿았어. 따뜻한 바다에서 받던 열과 물기가 줄고, 지면이 바람을 늦춰.",story.events.find(e=>e.key==="land")?.h??70,7.2],
    ["구름 씨앗","초속 17m 아래가 돼도 잠시 돌 수 있어. 이제 회전이 풀리는 것까지 같이 보자.",story.events.find(e=>e.key==="below")?.h??82,6.5],
    ["바다","우리 모형에선 소용돌이가 풀렸어. 실제 태풍은 온대저기압으로 바뀐 뒤에도 센 바람을 몰고 갈 수 있어.",story.end,6]
  ];
  function validRun(r){
    if(!r||r.version!==1||!r.seed||![r.seed.lon,r.seed.lat,r.variant,r.season].every(Number.isFinite)||!Array.isArray(r.actions)||r.actions.length>100)return false;
    return r.actions.every(a=>a&&Object.hasOwn(w.marks,a.type)&&[a.h,a.lon,a.lat].every(Number.isFinite));
  }
  function loadSaved(key=startKey){try{const x=JSON.parse(window.localStorage.getItem(key)||"null");
    if(!x||!validRun(x.run)||key===schoolKey&&!schoolSteps.includes(x.school?.step))return false;
    base=null;alt=null;pair=null;
    if(key===schoolKey)school=x.school;
    run=x.run;result=m.compute(run);hasSeed=!!x.hasSeed;chosenSeed=!!x.chosenSeed;variant=run.variant;seeds=(Array.isArray(x.seeds)?x.seeds:[]).filter(s=>s&&[s.lon,s.lat,s.hour].every(Number.isFinite)&&s.hour>=0&&s.hour<=m.limit&&s.lat>=0&&s.lat<=55&&s.lon>=92&&s.lon<=179.5).slice(0,3);rebuildFleet();
    if(validRun(x.base)){
      base=x.base;alt=m.compute(base);
      if(x.pair&&Number.isFinite(x.pair.hour)&&x.pair.hour>=0&&x.pair.hour<=m.limit&&[x.pair.spot?.lon,x.pair.spot?.lat].every(Number.isFinite)){
        const recipe=side=>weatherLevers.map((row,i)=>row.options.some(([id])=>id===x.pair[side]?.[i])?x.pair[side][i]:"");
        pair={hour:x.pair.hour,spot:x.pair.spot,A:recipe("A"),B:recipe("B")};
      }else if(key===schoolKey&&leverNames[school.weather]){
        const a=run.actions.filter(a=>a.type===school.weather).at(-1);
        if(a){
          run={...run,actions:run.actions.map(action=>action===a?{...action,lever:true}:action)};
          pair={hour:a.h,spot:{lon:a.lon,lat:a.lat},A:["","",""],B:weatherLevers.map(row=>row.options.some(([id])=>id===a.type)?a.type:"")};
        }
      }
    }
    mineH=limit(Number(x.h)||0,0,lastHour());if(Array.isArray(x.medal))medal=medal.map((_,i)=>!!x.medal[i]);
    return true;
  }catch{return false;}}
  function save(){try{window.localStorage.setItem(school?schoolKey:startKey,JSON.stringify({run,base,pair,seeds,hasSeed,chosenSeed,h:mode==="mine"?h:mineH,medal,school}));}catch{}}
  loadSaved();
  const map=makeMap($(".map"),land,w,hit,()=>syncMaps(map,otherMap));
  const otherMap=makeMap($(".map-a"),land,w,()=>{},()=>syncMaps(otherMap,map));
  function syncMaps(from,to){
    homeCamera=false;
    if(mode==="mine"&&alt&&splitMaps)to.setCamera(from.readCamera());
  }
  function layoutMaps(){
    const compare=mode==="mine"&&Boolean(alt);
    $(".sea").classList.toggle("split-maps",compare&&splitMaps);
    $(".map-a").hidden=!compare||!splitMaps;
    $('[data-act="mapMode"]').hidden=!compare;
    actionLabel("mapMode",splitMaps?"한 지도에 겹쳐 보기":"나란히 보기");
    $('[data-act="mapMode"]').setAttribute("aria-pressed",String(!splitMaps));
  }
  function fitMaps(points,reserve=false){
    layoutMaps();
    if(mode==="mine"&&run.scenario==="pacific-turn"){
      const track=[...pacificCoasts,...(alt?.frames??[]),...result.frames];
      map.fit(track,false,run.seed);
      if(alt&&splitMaps)otherMap.fit(track,false,run.seed);
      return;
    }
    map.fit(points,reserve);
    if(mode==="mine"&&alt&&splitMaps)otherMap.setCamera(map.readCamera());
  }
  const idxAt=(p,rel)=>{let lo=0,hi=p.length-1;const t=p[0][0]+rel;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(p[mid][0]<=t)lo=mid;else hi=mid-1;}return lo;};
  const timelineEnd=()=>mode==="observed"?nowRecord.p.at(-1)[0]-nowRecord.p[0][0]:mode==="watch"?story.end:lastHour();
  const current=()=>m.at(mode==="watch"?story:result,h);
  const say=(el,str)=>{if(el.textContent!==str)el.textContent=str;};
  const actionLabel=(id,t)=>say($('[data-act="'+id+'"]'),t);
  const checkpoint=()=>pair?.hour??run.actions.at(-1)?.h??0;
  function conditionInfo(side){
    const selected=(pair?.[side]??[]).filter(Boolean);
    if(side==="B"&&base){
      for(const a of run.actions){
        if(a.lever||base.actions.some(b=>a.type===b.type&&a.h===b.h&&a.lon===b.lon&&a.lat===b.lat))continue;
        if(!selected.includes(a.type))selected.push(a.type);
      }
    }
    return selected.map(id=>leverNames[id]??w.marks[id][0]).join(" · ")||"기본 조건";
  }
  const sideTitle=side=>side+" · "+(conditionInfo(side)==="기본 조건"?"원래 바다":"바꾼 바다");
  const lastEvent=(res,hour)=>res.events.filter(e=>e.h<=hour).at(-1);
  function endText(s){return s.ended?(s.born!==null?"회전이 풀렸어. 항해 기록에서 가장 셌던 때와 약해진 때를 찾아봐.":"씨앗이 흩어졌어. 위치·습도·위아래 바람 차이를 바꿔 다시 해 보자."):"이 바다의 관측 시간이 끝났어. 마지막 위치와 바람을 기록해 보자.";}
  function schoolSummary(s){
    if(school.step==="seed")return "필리핀 동쪽 추천 바다에서 시작하거나, 지도에서 씨앗을 놓을 바다를 골라 봐.";
    if(school.step==="birth")return "작은 구름이 어떻게 모여 도는지 따라가 봐. 태풍의 기준은 17 m/s야.";
    if(school.step==="weather")return "태풍이 되었어! A와 B의 앞바다 조건을 골라 비교해 봐.";
    if(school.step==="ending"){
      const a=m.at(alt,h);
      const event=lastEvent(result,h);
      const course=run.scenario==="pacific-turn"&&[result,alt].flatMap(path=>path.events)
        .find(event=>["recurve","pacific"].includes(event.key)&&h>=event.h&&h-event.h<15);
      if(course)return course.title+" "+course.detail;
      return "A "+windText(a.wind)+" · B "+windText(s.wind)+" m/s"+(event && h-event.h<3?" · "+event.title:"");
    }
    if(school.step==="answer")return "두 경로를 끝까지 따라왔어. 조건이 달라진 뒤 바람이 어떻게 달라졌을까?";
    return "도장 획득! 조건을 바꾸거나 두 풍속을 그래프로 비교해 봐.";
  }
  function summary(s){
    if(msg)return msg;
    if(school)return schoolSummary(s);if(pin&&tool==="inspect"){const e=w.local(pin.lon,pin.lat,h,run),v=w.combined(pin.lon,pin.lat,h,run,hasSeed?[s,...fleetAt(h).map(x=>x.frame)]:[]);const speed=Math.hypot(v.u,v.v),direction=["동","북동","북","북서","서","남서","남","남동"][(Math.round(Math.atan2(v.v,v.u)/(Math.PI/4))+8)%8];return (e.land?"육지":e.temp.toFixed(1)+"°C 바다")+" · 습도 "+Math.round(e.humidity)+"% · "+(speed<.2?"거의 고요":direction+"쪽으로 "+speed.toFixed(1)+"m/s")+" · 위아래 차이 "+e.shear.toFixed(1)+"m/s";}
    if(!hasSeed)return "구름 씨앗을 놓을 바다를 톡 눌러 봐. ‘도구’에서 앞바다를 먼저 바꿔도 좋아.";
    if(alt){const ref=m.at(alt,h);return "이동 거리 · A "+Math.round(ref.km)+" km / B "+Math.round(s.km)+" km";}
    if(s.ended||h>=timelineEnd())return endText(s);
    const e=lastEvent(result,h);if(e&&h-e.h<4)return e.detail;
    if(s.env.land)return "육지를 지나고 있어. 열 공급이 줄고 지면 마찰이 커져 바람이 느려져.";
    if(s.born===null)return s.closed?"낮은 곳에서 바람이 모여 돌아. 태풍이 될 만큼 자랄지 지켜보자.":"물기와 따뜻한 바다, 위아래 바람을 살펴봐.";
    return "지금 지나가는 바다는 "+s.env.temp.toFixed(1)+"°C야. "+(s.trend>.12?"바다에서 힘을 더 얻고 있어.":s.trend<-.12?"최대풍속이 조금씩 내려가고 있어.":"지나온 자리를 굵은 선으로 따라가 봐.");
  }
  function paint(){
    const hist=mode==="observed",watch=mode==="watch";const range=$('[data-range="time"]');
    all(".routes button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.act===mode)));
    const missionNav=$(".routes");
    if (school && !missionNav.classList.contains("mission-voyage")) {
      missionNav.classList.add("mission-voyage");
      missionNav.insertAdjacentHTML("beforeend",'<ol class="voyage-milestones" aria-label="한살이 미션 진행"><li>씨앗</li><li>발생</li><li>비교</li><li>발견</li></ol>');
    }
    missionNav.classList.toggle("school-active",Boolean(school));
    $(".lab").classList.toggle("school-mission",Boolean(school));
    $(".lab").classList.toggle("observed-voyage",hist);
    $('[data-act="schoolObserved"]').hidden=!school;
    $('.header-actions [data-act="schoolMission"]').hidden=!(hist&&schoolEntry);
    $(".header-actions").classList.toggle("has-school-route",Boolean(school||hist&&schoolEntry));
    const comparing=mode==="mine"&&Boolean(alt);
    $(".sea").classList.toggle("comparing",comparing);
    $(".sea").classList.toggle("hud-open",Boolean(dialog&&hud));
    $(".lab").classList.toggle("voyage-comparison",comparing);
    $(".comparison-strip").hidden=!comparing;
    layoutMaps();
    const experiment=mode==="mine";
    $(".actions").hidden=experiment;
    $(".experiment-actions").hidden=!experiment;
    $('[data-act="showGraph"]').disabled=!hasSeed;
    $('[data-act="conditions"]').disabled=!hasSeed||Boolean(school&&["seed","birth"].includes(school.step));
    $('[data-act="freeExperiment"]').setAttribute("aria-label",school?"직접 실험":"직접 실험 도구");
    say(out("summaryA"),"A: "+(comparing?conditionInfo("A"):"기본"));
    say(out("summaryB"),"B: "+(comparing?conditionInfo("B"):"선택 전"));
    $('[data-act="conditions"]').setAttribute("aria-label","조건 설정 · "+out("summaryA").textContent+" · "+out("summaryB").textContent);
    actionLabel("playExperiment",playing?"잠깐 멈춤":school
      ? ({seed:"추천 바다에 씨앗",birth:"발생까지 보기",weather:"조건 고르기"}[school.step]??"재생")
      : hasSeed?"재생":"씨앗 놓기");
    const quickStep=mode==="mine"&&(school?["birth","ending","answer"].includes(school.step):hasSeed);
    $('[data-act="experimentStep"]').hidden=!quickStep;
    actionLabel("experimentStep",school?({birth:"발생 장면",ending:"결과로 이동",answer:"결과 맞히기"}[school.step]??""):"+6시간");
    const milestones=missionNav.querySelector(".voyage-milestones");
    if(milestones)milestones.hidden=!school;
    if(school){
      const focus={seed:0,birth:1,weather:2,ending:2,answer:3,done:4}[school.step];
      [...milestones.children].forEach((item,i)=>{
        const next=i<focus?"done":i===focus?"now":"later";
        if(item.dataset.progress!==next){item.dataset.progress=next;item.setAttribute("aria-current",i===focus?"step":"false");}
      });
      actionLabel("play",playing?"잠깐 멈춤":{seed:"추천 바다에 씨앗",birth:"발생까지 보기",weather:"앞바다 바꾸기",ending:"두 경로 따라가기",answer:"결과 맞히기",done:"풍속 그래프"}[school.step]);
      actionLabel("jump",{birth:"발생 장면으로",ending:"결과로 이동",answer:"두 경로 다시 재생",done:"두 경로 다시 재생"}[school.step]||"");
      $('[data-act="jump"]').hidden=!["birth","ending","answer","done"].includes(school.step);
      actionLabel("action3","직접 실험");
      $('[data-act="action4"]').hidden=!comparing;
      actionLabel("action4","B 조건 다시 고르기");
    }else{
      actionLabel("play",playing?"멈춤":(!hist&&mode==="mine"&&!hasSeed?"씨앗 놓기":h>=timelineEnd()?"다시 보기":"재생"));
      actionLabel("jump",watch?"다음 장면":hist?"다음 관측":"+6시간");
      actionLabel("action3",watch?"원리 그림":hist?"다른 태풍":"도구");
      actionLabel("action4",watch?"건너뛰기":hist?"자료 보기":"A/B 비교");
      $('[data-act="jump"]').hidden=false;
      $('[data-act="action4"]').hidden=false;
    }
    if(hist){
      otherMap.sleep();
      const pts=observedPoints,idx=idxAt(nowRecord.p,histElapsed),a=nowRecord.p[idx],type=["열대저압부","태풍","온대저기압"][a[5]];
      say(out("mapTitle"),"JMA 관측 · "+nowRecord.year+" "+nowRecord.name);
      say(out("key"),"실선 · 지나온 길　점선 · 전체 경로\n"+(showWind?"구름·바람":"구름")+" · 교육 모형");
      say(out("stage"),type);say(out("stats"),(a[3]===null?"풍속 미기록":a[3]+" m/s")+" · "+a[4]+" hPa");
      say(out("say"),msg||("중심 위치 "+coords(pts[idx])+" · 관측 "+(idx+1)+"/"+pts.length));
      say(out("time"),date(a[0]));range.disabled=false;range.max=String(pts.length-1);range.step="1";range.value=String(idx);range.setAttribute("aria-valuetext",date(a[0]));
      map.set({kind:"history",frame:pts[idx],track:pts.slice(0,idx+1),all:pts,
        run:historyAir,wind:showWind,moving:!dialog,revision:version,h:histElapsed});return;
    }
    const res=watch?story:result,rr=watch?storyRun:run,s=m.at(res,h),empty=!watch&&!hasSeed;
    if(comparing){
      const reference=m.at(alt,h);
      say(out("windA"),reference.ended?"추적 끝":windText(reference.wind)+" m/s");
      say(out("windB"),s.ended?"추적 끝":windText(s.wind)+" m/s");
      for(const side of ["A","B"]){
        const selected=side===windField;
        const button=$('[data-act="wind'+side+'"]');
        const conditions=conditionInfo(side),title=sideTitle(side);
        say(out("title"+side),title);say(out("condition"+side),conditions);
        button.setAttribute("aria-pressed",String(splitMaps||selected));
        button.setAttribute("aria-label",title+" · "+conditions+" · "+out("wind"+side).textContent+
          (splitMaps?" · 이 조건 설정":selected?" · 바람 표시 중":" · 이 바람 표시"));
      }
    }
    say(out("mapTitle"),school?"미션 5 · "+(alt?"바다 A와 B":"태풍의 한살이"):watch?"구경하는 항해 · "+(storyIndex+1)+"/"+guide.length:alt?"내 태풍 · 비교 실험 B":run.origin&&!chosenSeed?"관측에서 시작한 교육 모형":"내 태풍 · 자유 실험");
    say(out("key"),!watch&&fleet.length?"숫자 · 씨앗 번호　짧은 화살표 · 주변 바람":alt&&!watch?"점선 A · 원래 바다　실선 B · 바꾼 바다":(layer==="base"?"경로 · 청록 17 미만 / 주황 17 이상 / 자주 33 이상 (m/s)":layers[layer][1]));
    say(out("stage"),empty?"씨앗을 놓을 바다":s.stage);
    say(out("stats"),empty?"수온 · 공기 · 바람":windText(s.wind)+"m/s · "+s.pressure+"hPa");
    say(out("say"),watch?guide[storyIndex][0]+"  “"+guide[storyIndex][1]+"”":summary(s));
    say(out("time"),"바다 "+clock(h));range.step=String(m.STEP);range.max=String(timelineEnd());range.value=String(h);range.disabled=empty||Boolean(school&&!["answer","done"].includes(school.step));range.setAttribute("aria-valuetext",clock(h));
    if(homeCamera&&mode==="mine"&&!empty&&!comparing){const c=map.readCamera();if(Math.abs(c.lon-s.lon)>c.scale*.34||Math.abs(c.lat-s.lat)>c.scale*.25)map.goTo(s);}
    const track=empty?[]:res.frames.slice(0,Math.min(res.frames.length,Math.round(h/m.STEP)+1));
    const reference=comparing?alt.frames.slice(0,Math.round(h/m.STEP)+1):null;
    const separate=comparing&&splitMaps,moving=playing&&(!dialog||hud);
    map.set({kind:"model",h,run:rr,frame:s,track,companions:watch?[]:fleetAt(h),hasFleet:!watch&&fleet.length>0,empty,
      reference:separate?null:reference,referenceRun:separate?null:base,windField,pin:watch?null:pin,
      comparisonSide:separate?"B":null,moving,wind:showWind,layer,revision:version});
    if(separate)otherMap.set({kind:"model",h,run:base,frame:reference.at(-1),track:reference,empty:false,
      comparisonSide:"A",moving,wind:showWind,layer,revision:version});
    else otherMap.sleep();
  }
  function switchMode(next){
    if(dialog)closeSheet(false);if(mode==="mine")mineH=h;playing=false;msg="";pin=null;mode=next;placingExtra=false;homeCamera=true;version++;
    if(next==="watch"){storyIndex=0;storySec=0;h=0;playing=true;map.fit(story.frames);}
    if(next==="mine"){h=mineH;fitMaps(alt?[...alt.frames,...result.frames]:hasSeed?result.frames.slice(0,Math.max(1,Math.round(h/m.STEP)+1)).concat([{lon:run.seed.lon-14,lat:run.seed.lat+11},{lon:run.seed.lon+5,lat:run.seed.lat-3}]):[{lon:112,lat:5},{lon:156,lat:38}],Boolean(alt));tool=hasSeed?"inspect":"seed";}
    if(next==="observed"){
      observedPoints=nowRecord.p.map(([,lon,lat,wind,,stage])=>({lon,lat,wind,stage}));
      const firstTyphoon=nowRecord.p.find(p=>p[5]===1)??nowRecord.p[0];
      h=histElapsed=firstTyphoon[0]-nowRecord.p[0][0];
      fitObservedTrack();
    }
    paint();save();
  }
  function openObserved(record){
    if(!record){
      const pool=records.length>1?records.filter(item=>item!==nowRecord):records;
      record=pool[Math.floor(Math.random()*pool.length)];
    }
    if(!record)return;
    if(dialog)closeSheet(false);
    nowRecord=record;
    if(school)leaveSchool("observed");
    else switchMode("observed");
  }
  function fitObservedTrack(){map.fit(observedPoints,false,null,44);}
  function setHour(n,automatic=false){
    const oldHour=h,end=timelineEnd();
    if(mode==="observed"){histElapsed=limit(n,0,end);h=histElapsed;}
    else{h=limit(Math.round(n/m.STEP)*m.STEP,0,end);if(mode==="watch"&&!automatic){const i=guide.reduce((k,v,j)=>h>=v[2]?j:k,0);storyIndex=i;const start=guide[i][2],next=guide[i+1]?.[2]??start;storySec=next>start?(h-start)/(next-start)*guide[i][3]:0;}}
    if(n>=end&&(mode!=="watch"||!automatic))playing=false;
    if(school&&(school.step==="birth"||school.step==="ending")&&h>=schoolTarget()){
      h=schoolTarget();
      playing=false;
      if(school.step==="birth"){
        const born=m.at(result,h).born!==null;
        school.step=born?"weather":"seed";
        if(!born)msg="이 씨앗은 태풍이 되기 어려웠어. 추천 바다에서 다시 시도해 봐.";
      }else school.step="answer";
      save();
    }
    if(!automatic)save();paint();
    if(!dialog&&!school&&automatic&&mode==="mine"&&hasSeed&&oldHour<result.end&&h>=result.end&&m.at(result,h).ended){
      openSheet("ending");
      window.setTimeout(()=>{if(dialog==="ending")closeSheet(true);},8500);
    }
  }
  function restartSeed(p,scenario){
    if(w.isLand(p.lon,p.lat)){msg="여기는 육지야. 씨앗을 놓을 바다를 골라 봐.";paint();return;}
    if(p.lon<92||p.lon>179.5||p.lat<0||p.lat>55){msg="이 실험은 북서태평양에서 해. 적도와 북위 55° 사이의 바다를 골라 줘.";paint();return;}
    if(placingExtra&&hasSeed){
      if(seeds.length>=3||h>m.limit){msg="이 바다에는 씨앗을 네 개까지 놓을 수 있어. 시간을 되감거나 새 바다를 열어 봐.";paint();return;}
      if([m.at(result,h),...fleetAt(h).map(x=>x.frame)].some(s=>!s.ended&&w.km(p,s)<65)){msg="두 씨앗을 구별할 수 있게 조금 떨어진 바다를 골라 봐.";paint();return;}
      seeds.push({lon:p.lon,lat:p.lat,hour:h});rebuildFleet();placingExtra=false;tool="inspect";pin=null;playing=false;homeCamera=false;version++;msg=(seeds.length+1)+"번 씨앗을 놓았어. 재생해서 두 중심이 어느 쪽으로 가는지 봐.";save();paint();return;
    }
    seeds=[];fleet=[];placingExtra=false;run={...m.fresh(p.lon,p.lat,variant,run.season),actions:hasSeed?[]:run.actions.filter(a=>a.h===0)};
    if(scenario)run.scenario=scenario;
    base=null;alt=null;pair=null;h=0;mineH=0;result=m.compute(run);chosenSeed=true;hasSeed=true;tool="inspect";pin=null;version++;
    if(scenario){
      homeCamera=false;
      fitMaps(result.frames);
    }
    if(school){school.step="birth";msg="";}else msg="씨앗을 놓았어. ‘재생’을 누르면 구름이 움직이기 시작해.";
    playing=false;save();paint();
  }
  function apply(type,p){
    if(type==="seed"){restartSeed(p);return;}if(type==="inspect"){pin=p;msg="";paint();return;}
    if((type==="warm"||type==="cool")&&w.isLand(p.lon,p.lat)){msg="바닷물 도구는 바다에 놓을 수 있어. 해안 바깥을 눌러 봐.";paint();return;}
    if((h>=lastHour()||h>m.limit)&&hasSeed){msg="시간 막대를 조금 되감은 뒤 도구를 놓아 봐.";paint();return;}
    if(run.actions.length>=100){msg="이 항해에 놓을 수 있는 도구를 모두 썼어. 수첩에서 새 바다를 열 수 있어.";paint();return;}
    run=m.intervene(run,h,type,p.lon,p.lat);result=m.compute(run);rebuildFleet();version++;pin=p;msg=w.marks[type][0]+" 놓음 · "+coords(p)+". 재생해서 지나갈 때를 보자.";save();paint();
  }
  function hit(p){
    if(dialog&&(!hud||dialog!=="place"))return;
    if(school){if(school.step==="seed")restartSeed(p);return;}
    if(dialog==="place")closeSheet(false);
    if(mode==="mine"){apply(tool,p);return;}
    if(mode==="observed"){const points=observedPoints;let nearest=0;points.forEach((v,i)=>{if(w.km(p,v)<w.km(p,points[nearest]))nearest=i;});playing=false;msg="";setHour(nowRecord.p[nearest][0]-nowRecord.p[0][0]);}
  }
  function openSheet(id,pg=0){
    const lab=$(".lab"),sh=$(".sheet");
    const overlay=mode==="mine"&&hudPanels.has(id);
    if(!dialog)previousFocus=document.activeElement;
    if(!overlay&&(!dialog||hud)){playingBefore=playing;playing=false;}
    if(overlay&&dialog&&!hud){playing=playingBefore;playingBefore=false;}
    if(["profile","place","conditions","experimentReset"].includes(id))playing=false;
    dialog=id;hud=overlay;pageNo=pg;
    (hud?$(".sea"):lab).append(sh);
    sh.classList.toggle("voyage-hud",hud);
    sh.classList.toggle("condition-hud",id==="conditions");
    sh.setAttribute("aria-modal",String(!hud));
    sh.hidden=false;
    for(const el of lab.children)el.inert=!hud&&el!==sh;
    sheetContent();sh.querySelector('[data-act="close"]').focus({preventScroll:true});paint();
  }
  function closeSheet(resume=true){
    const sh=$(".sheet");
    playing=resume&&(hud?playing:playingBefore);
    dialog="";hud=false;sh.hidden=true;for(const el of $(".lab").children)el.inert=false;playingBefore=false;
    if(previousFocus?.isConnected)previousFocus.focus?.({preventScroll:true});previousFocus=null;paint();
  }
  function show(title,body,foot=""){
    say(out("sheetTitle"),title);$(".sheet").setAttribute("aria-label",title);$('[data-slot="body"]').innerHTML=body;$('[data-slot="foot"]').innerHTML=foot;
  }
  const grid=items=>'<div class="tile-grid">'+items.join("")+'</div>';
  const pager=(count)=>btn("prevPage","이전",pageNo<=0?"disabled":"")+'<span>'+String(pageNo+1)+" / "+count+'</span>'+btn("nextPage","다음",pageNo>=count-1?"disabled":"");
  function schoolFinding(){
    const start=checkpoint(),end=Math.min(alt.end,result.end);
    let hour=start,gap=-1;
    for(let t=start;t<=end;t+=m.STEP){
      const a=m.at(alt,t),b=m.at(result,t);
      if(a.ended||b.ended)break;
      const diff=Math.abs(a.wind-b.wind);
      if(diff>gap){gap=diff;hour=t;}
    }
    return {hour,gap,a:m.at(alt,hour),b:m.at(result,hour)};
  }
  function sheetContent(){
    if(dialog==="conditions"){
      const different=draft.A.some((type,i)=>type!==draft.B[i]);
      const shortLabel=(side)=>draft[side].filter(Boolean).map(type=>leverNames[type]).join(" · ")||"기본 조건";
      const tabs='<div class="lever-sides" role="group" aria-label="조건을 바꿀 바다">'+["A","B"].map(side=>
        btn("editSea/"+side,"바다 "+side+"<small>"+shortLabel(side)+"</small>",'aria-pressed="'+(editSide===side)+'"')).join("")+'</div>';
      const levers=weatherLevers.map(({name,icon,options},i)=>
        '<div class="weather-lever"><strong><span aria-hidden="true">'+icon+'</span> '+name+'</strong><div role="group" aria-label="'+name+'">'+
        [options[0],["","기본"],options[1]].map(([id,label])=>
          btn("lever/"+i+"/"+id,label,'aria-pressed="'+(draft[editSide][i]===id)+'" data-weather="'+id+'"')).join("")+'</div></div>').join("");
      show("A·B 조건 설정",tabs+levers+'<p class="lever-note" role="status">'+
        (different?"같은 장소와 시각에서 앞바다 조건을 비교해.":"A와 B에서 조건을 하나 이상 다르게 골라 봐.")+'</p>',
        btn("applyLevers","조건 적용 · 재생",'class="primary"'+(different?"":" disabled")));
      return;
    }
    if(dialog==="experimentReset"){
      show("처음부터 다시할까?","<p>지금 비교는 끝내고, 씨앗을 고르는 화면으로 돌아가.</p>",
        btn("resetExperiment","처음부터 시작",'class="primary"')+btn("close","계속 관찰"));
      return;
    }
    if(dialog==="schoolAnswer"){
      const {hour,gap,a,b}=schoolFinding();
      if(gap<1){
        show("바람이 거의 같았어","<p>이 바다에서는 두 바람의 차이가 작았어. 앞바다 조건을 바꿔 다시 비교해 보자.</p>",btn("conditions","새 조건 고르기"));
        return;
      }
      show("어느 쪽의 바람이 더 약했어?",
        "<p>바다 "+clock(hour)+" · 같은 시각의 최대풍속</p>"+
        grid([tile("schoolGuess/"+(a.wind<b.wind?"yes":"no"),sideTitle("A"),windText(a.wind)+" m/s"),
          tile("schoolGuess/"+(b.wind<a.wind?"yes":"no"),sideTitle("B"),windText(b.wind)+" m/s")])+
        (lessonMsg?"<p role='status'>"+lessonMsg+"</p>":""),btn("schoolEvidence","이 비교 시각으로"));
      return;
    }
    if(dialog==="schoolStamp"){
      show("다섯 번째 관찰 도장을 모았어!",
        "<p>같은 곳에서 출발한 태풍도 지나가는 바다의 조건에 따라 다르게 자라.</p>",
        btn("profile","두 풍속 다시 보기")+btn("schoolHome","탐험 기지로",'class="primary"'));
      return;
    }
    if(dialog==="schoolFree"){
      show("직접 바다를 골라 볼까?","<p>도구와 위치를 네가 정할 수 있어. 안내 실험은 이 자리부터 이어 볼 수 있게 저장할게.</p>",
        btn("schoolExit","직접 실험 열기",'class="primary"')+btn("close","이어서 관찰"));
      return;
    }
    if(dialog==="schoolMenu"){
      show("미션 5 · 관측 수첩",grid([
        tile("schoolKeep","관찰 계속","현재 단계로 돌아가기"),
        tile("schoolFree","직접 실험","도구와 위치를 자유롭게 고르기"),
        tile("schoolHome","탐험 기지","다섯 미션으로 돌아가기"),
        tile("schoolSay","안내 다시 듣기","지금 할 일 듣기"),
        tile("schoolRestart","새 씨앗으로 다시 도전")
      ]));
      return;
    }
    if(dialog==="menu"){
      const items=[["missions","다섯 미션","바다에서 태풍까지"],[mode==="observed"?"historyMenu":"observed","실제 태풍",mode==="observed"?"지난 기록과 현재 발표":"지난 태풍 하나를 무작위로 열기"],["display","지도 보기","바람 · 수온 · 빠르기"],["journal","항해 기록","언제 자라고 약해졌을까?"],["resetAsk","새 바다","씨앗 위치와 계절 바꾸기"],["tell","다시 듣기","현재 안내 한 문장"],["sources","자료와 소스","관측 출처 · 소스 내려받기"],["compare","조건 하나 바꾸기","같은 바다에서 A/B 실험"]];
      if(schoolEntry)items.unshift(["schoolMission","안내 미션 이어하기","미션 5의 마지막 단계로"]);
      const pages=Math.ceil(items.length/4);
      show("관측 수첩",grid(items.slice(pageNo*4,pageNo*4+4).map(x=>tile(...x))),pager(pages));return;
    }
    if(dialog==="tools"){
      const list=fields[pageNo];
      show("어디의 날씨를 바꿔 볼까?",grid(list.map(id=>tile("tool/"+id,id==="seed"?"구름 씨앗":id==="inspect"?"관측 돋보기":w.marks[id][0],explanations[id]??(id==="seed"?"새 항해의 시작점":"누른 곳의 날씨 읽기"),'aria-pressed="'+(tool===id)+'"'))),pager(fields.length)+(hasSeed?btn("fleet","내 씨앗들"):"")+btn("worldRoom","세계 실험"));return;
    }
    if(dialog==="place"){
      const label=tool==="seed"?"구름 씨앗":tool==="inspect"?"관측 돋보기":w.marks[tool][0];
      show(label+" 놓을 곳",'<p>'+ (tool==="seed"?"바다에서 시작할 위치를 골라.":tool==="inspect"?"날씨를 읽을 위치를 골라.":"도구를 놓은 시각과 위치가 항해에 남아.")+'</p>'+grid([tile("placeMap","지도에서 고르기","원하는 곳을 한 번 탭"),tile("placeAhead",tool==="seed"?(placingExtra?"동쪽 바다":"추천 바다"):hasSeed?"앞바다에 놓기":"추천 바다",tool==="seed"&&placingExtra?"북위 19° · 동경 146°":hasSeed&&tool!=="seed"?"현재 이동 방향 앞쪽":"북위 16° · 동경 139°"),tile("placeHere",hasSeed&&tool!=="seed"?"중심 근처":"다른 바다",tool==="seed"&&placingExtra?"북위 13° · 동경 151°":hasSeed&&tool!=="seed"?"지금 태풍이 있는 곳":"북위 14° · 동경 150°"),tile("tools","다른 도구","도구 목록으로") ]));return;
    }
    if(dialog==="ending"){
      const f=result.frames.at(-1);
      show("내 태풍의 마지막 기록","<p>"+f.stage+" · 최고 "+windText(f.peak)+"m/s · 이동 "+Math.round(f.km)+"km · "+num(f.h)+"시간</p>",btn("rerunTrack","경로 다시보기")+btn("profile","풍속 그래프"));return;
    }
    if(dialog==="worldRoom"){show("세계 지도에서 자유 실험","<p>태풍랩 원작을 열어 세계 지도에서 기상 도구를 놓고 실제 폭풍을 찾아봐. 이 관측소의 씨앗과 기록은 여기에 남아.</p>",link("https://typhoon.typostudio.dev/","태풍랩 세계 지도 열기"));return;}
    if(dialog==="fullHelp"){show("실험만 한 화면에",'<p>새 창에서 지도를 화면에 맞춰 열거나, 인터넷 없이 쓸 수 있는 HTML 한 파일을 저장해.</p>'+grid([tile("singleOpen","실험만 열기","새 창"),tile("singleFile","한 파일 저장","오프라인 HTML")]));return;}
    if(dialog==="display"){
      const keys=Object.keys(layers);if(pageNo===0)show("지도와 재생",grid([tile("wind","주변 바람 "+(showWind?"켜짐":"꺼짐"),"짧은 선과 화살표",'aria-pressed="'+showWind+'"'),tile("speed","빠르기 "+speed+"시간/초","내 실험과 지난 관측"),tile("colors","지도 색 고르기",layers[layer][0]),tile("whole","경로 전체 보기","지나온 이동 경로에 맞추기")]));
      else show("지도 색 고르기",grid(keys.map(k=>tile("layer/"+k,layers[k][0],"",'aria-pressed="'+(layer===k)+'"'))));return;
    }
    if(dialog==="compare"){
      if(mode!=="mine"||!hasSeed){show("같은 씨앗으로 두 번",'<p>내 실험에서 바다에 씨앗을 놓고 조금 키워 봐. 그때의 위치와 바람을 그대로 복사해 두 바다를 비교할 수 있어.</p>',btn("needSeed","내 실험 열기"));return;}
      if(!alt){show("원래 바다를 A로 남길까?",'<p>지금까지의 실험을 A에 남겨. B는 지금 시각부터 날씨를 바꿀 수 있어. 두 경로와 바람을 같은 시각에 읽어 보자.</p>',btn("makeBranch","이 시각에서 B 만들기",'class="primary"'));return;}
      show("같은 시각의 A와 B",'<p>나란히 보면 같은 시각의 경로와 풍속을 비교할 수 있어.</p>'+grid([tile("branchTools","B 앞바다 바꾸기","도구 선택"),tile("grade","발견 기록하기","가장 다를 때 찾기")]));return;
    }
    if(dialog==="grade"){
      if(!alt)return;
      const start=pair?.hour??Math.max(0,run.actions.find(a=>!base.actions.some(b=>b.type===a.type&&b.h===a.h&&b.lon===a.lon&&b.lat===a.lat))?.h??h);
      let best=start,diff=-1;const reached=Math.min(h,Math.max(result.end,alt.end));for(let t=start;t<=reached;t+=m.STEP){const d=Math.abs(m.at(alt,t).wind-m.at(result,t).wind);if(d>diff){best=t;diff=d;}}
      if(!chosenSeed||result.frames.at(-1).born===null&&alt.frames.at(-1).born===null||diff<1){show("두 바다의 차이 찾기","<p>직접 놓은 씨앗을 태풍까지 키우고, B 앞바다를 한 곳 바꿔 봐. 재생해서 두 바람이 충분히 달라지면 발견을 남길 수 있어.</p>",btn("branchTools","B 도구 고르기"));return;}
      const a=m.at(alt,best),b=m.at(result,best);show("어느 쪽 바람이 더 셌어?",'<p>네가 본 '+num(best)+'시간째 기록이야.</p><div class="details"><span>A '+windText(a.wind)+'m/s</span><span>B '+windText(b.wind)+'m/s</span></div>'+grid([tile("gradeGuess/"+(a.wind>b.wind?"yes":"no"),"원래 바다 A"),tile("gradeGuess/"+(b.wind>a.wind?"yes":"no"),"바꾼 바다 B")])+(lessonMsg?"<p>"+lessonMsg+"</p>":""));return;
    }
    if(dialog==="profile"){windProfile();return;}
    if(dialog==="windKey"){show("두 가지 바람을 찾아봐","<p>짧은 화살표는 그 자리의 공기가 갈 쪽이야. 굵은 길은 태풍 중심이 지나간 곳이야.</p><div class='trail-key'><span>청록 · 17 미만</span><span>주황 · 17 이상</span><span>자주 · 33 이상</span></div><p>길의 색은 당시의 중심 부근 최대풍속(m/s)이야. 지도 돋보기는 누른 지점의 바람을 읽어 줘.</p>",btn("journal","지나온 항해"));return;}
    if(dialog==="journal"){
      if(mode==="observed"){openSheet("profile");return;}const rr=mode==="watch"?story:result;const list=rr.events.filter(e=>e.h<=h);const pages=Math.max(1,Math.ceil(list.length/2));pageNo=limit(pageNo,0,pages-1);
      const f=m.at(rr,h);show("지나온 항해",'<p class="chapter">'+(hasSeed||mode==="watch"?"이동 "+Math.round(f.km).toLocaleString("ko-KR")+"km · 여기까지 최고 "+windText(f.peak)+"m/s":"씨앗을 놓으면 기록이 시작돼.")+'</p>'+(hasSeed||mode==="watch"?list.slice(pageNo*2,pageNo*2+2).map(e=>'<div class="list-row"><strong>'+num(e.h)+'시간 · '+e.title+'</strong><br>'+e.detail+'</div>').join(""):""),pager(pages)+btn("profile","풍속 그래프")+btn("windKey","경로 색"));return;
    }
    if(dialog==="historyMenu"){
      show("실제 태풍 찾기",grid([tile("records","지난 관측 "+records.length+"개","시간별 경로와 풍속"),link("https://www.weather.go.kr/w/hazard/typhoon/report.do","기상청 현재 태풍"),link("https://www.jma.go.jp/bosai/map.html#contents=typhoon","일본기상청 현재 태풍"),link("https://typhoon.typostudio.dev/","원작의 세계 폭풍 40개"),...(mode==="observed"?[tile("profile","풍속 그래프","가장 셌던 때 찾기"),tile("histBranchAsk","이 위치로 실험","관측에서 새 모형 시작")]:[])]));
      return;
    }
    if(dialog==="histBranchAsk"){show("여기서 새 항해를 시작할까?","<p>현재 내 실험을 이 관측 시각의 위치에서 시작해. 이후 경로와 세기는 모형이 계산해. 실제 태풍의 기록은 그대로 다시 볼 수 있어.</p>",btn("historicBranch","이 위치로 시작")+btn("close","관측 계속"));return;}
    if(dialog==="records"){
      const p=records.slice(pageNo*pagesize,pageNo*pagesize+pagesize);
      show("지난 태풍 "+records.length+"개",grid(p.map(rec=>tile("record/"+rec.id,rec.name,String(rec.year)+"년 · JMA", 'aria-pressed="'+(nowRecord===rec)+'"'))),pager(Math.ceil(records.length/pagesize)));return;
    }
    if(dialog==="sources"){
      const record=nowRecord??records[0],ref="https://www.data.jma.go.jp/typhoon/data/T"+record.id+".pdf";
      show("관측 자료와 모형","<p>"+(mode==="observed"?"경로와 수치는 JMA 기록이야. 구름과 바람의 움직임은 원리를 보여 주는 교육 모형이야. 풍속 기록이 없는 시각은 ‘미기록’으로 보여 줘.":"색과 바람은 원리를 살펴보는 교육 모형이야. 실제 태풍 탭에서 시각별 관측값을 볼 수 있어.")+"</p>"+grid([link(ref,record.name+" 관측표"),link("https://www.weather.go.kr/w/hazard/typhoon/report.do","기상청 현재 발표"),link("https://typhoon.typostudio.dev/","원작 자유 실험"),tile("sourceZip","소스 내려받기","기능별 JS와 작업지시서"),tile("singleFile","한 파일 저장","오프라인 HTML")]));return;
    }
    if(dialog==="resetAsk"){
      show("새 항해 시작",'<p>현재의 A/B 항해를 새 바다로 바꿔. 모은 미션 도장은 수첩에 남아.</p>'+grid([tile("reset/0","따뜻한 계절","기본 바다"),tile("reset/-2","서늘한 계절","바탕 수온 2°C 낮게")]),btn("close","지금 항해 계속"));return;
    }
    if(dialog==="missions"){
      const ids=pageNo===0?[0,1,2,3]:[4];
      show("다섯 미션",grid(ids.map(i=>tile("mission/"+i,(i+1)+". "+(i<4?lessons[i].title:"내 태풍의 한살이"),medal[i]?"관측 도장 받음":i>0&&!medal[i-1]?"앞 미션을 마치면 열려":"관측 시작",i>0&&!medal[i-1]?"disabled":""))),pager(2));return;
    }
    if(dialog==="lesson"){
      const l=lessons[lessonId];const studying=mode==="watch"&&!quiz&&seen===-1;
      const controls=grid([tile("choice/0",l.a,"",!quiz&&choice===0?'aria-pressed="true"':""),tile("choice/1",l.b,"",!quiz&&choice===1?'aria-pressed="true"':"")]);
      show((lessonId+1)+". "+l.title,'<p>'+(!quiz?l.hint:l.q)+'</p><canvas class="section-fig" aria-label="'+l.tag+' 원리 그림 · '+(choice?l.b:l.a)+'"></canvas>'+controls+(lessonMsg?'<p>'+lessonMsg+'</p>':""),studying?btn("close","항해 계속 보기"):!quiz?btn("lessonQuiz","발견 고르기",seen===3?'class="primary"':"disabled"):btn("lessonView","다시 관찰"));
      const c=$(".section-fig");if(c)section(c,lessonId,choice);return;
    }
    if(dialog==="stamp"){
      show(lessonId<4?"관측 도장을 받았어":"내 태풍 발견 기록",'<p>'+lessonMsg+'</p>',lessonId<3?btn("mission/"+(lessonId+1),"다음 미션"):lessonId===3?btn("mission/4","내 태풍 만들기"):btn("journal","내 항해 기록"));return;
    }
    if(dialog==="fleet"){
      if(mode!=="mine"||!hasSeed){show("같은 바다의 씨앗들","<p>먼저 바다에 구름 씨앗 하나를 놓아 봐.</p>",btn("needSeed","내 실험 열기"));return;}
      const states=[{id:1,frame:current()},...fleetAt(h)];
      show("같은 바다 · "+num(h)+"시간",grid(states.map(x=>tile("seekStorm/"+x.id,x.id+"번 · "+x.frame.stage,windText(x.frame.wind)+"m/s · "+coords(x.frame)))),seeds.length<3&&h<=m.limit?btn("addSeed","여기에 씨앗 더하기"):"");return;
    }
    if(dialog==="reseed"){
      show("씨앗을 어떻게 놓을까?","<p>같은 바다에 하나 더 놓으면 함께 자라. 새 항해를 고르면 첫 시각부터 다시 시작해.</p>",(seeds.length<3&&h<=m.limit?btn("addSeed","씨앗 더하기"):"")+btn("confirmSeed","새 항해로 교체")+btn("close","닫기"));return;
    }
  }
  function windProfile(){
    const observed=mode==="observed", rr=mode==="watch"?story:result;
    const points=observed?nowRecord.p.map(a=>({time:a[0]-nowRecord.p[0][0],wind:a[3]})):rr.frames.map(f=>({time:f.h,wind:f.wind}));
    const comparison=mode==="mine"&&alt?alt.frames.map(f=>({time:f.h,wind:f.wind})):[];
    const end=Math.max(1,points.at(-1).time,comparison.at(-1)?.time??0),top=Math.ceil(Math.max(34,...points.map(p=>p.wind||0),...comparison.map(p=>p.wind||0))/10)*10;
    const x=t=>37+315*t/end,y=wind=>95-77*wind/top;
    const path=(ps,color,dash)=>{let pen=false,d="",dots="";for(const p of ps){if(p.wind===null){pen=false;continue;}d+=(pen?"L":"M")+x(p.time).toFixed(1)+" "+y(p.wind).toFixed(1)+" ";if(observed)dots+='<circle cx="'+x(p.time).toFixed(1)+'" cy="'+y(p.wind).toFixed(1)+'" r="1.8" fill="'+color+'"/>';pen=true;}return '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="2.5" '+(dash?'stroke-dasharray="5 3"':'')+'/>'+dots;};
    const peak=[...points,...comparison].reduce((best,p)=>p.wind!=null&&(best==null||p.wind>best.wind)?p:best,null);
    const t=observed?histElapsed:h,atX=x(Math.min(end,t)),aInk="#735689",bInk=comparison.length?"#286b7a":observed?"#72429c":"#b45136";
    const atTime=ps=>t<=ps.at(-1)?.time?ps.filter(p=>p.time<=t).at(-1):null;
    const here=atTime(points),there=atTime(comparison);
    const mark=(p,ink)=>p?.wind==null?"":'<circle cx="'+x(p.time)+'" cy="'+y(p.wind)+'" r="3.2" fill="'+ink+'"/>';
    const svg='<svg viewBox="0 0 365 118" role="img" aria-label="시간에 따른 최대풍속. 최고 '+(peak?windText(peak.wind):"미기록")+'m/s"><g font-size="10" fill="#335966">'+[0,17,top].map(n=>'<path d="M34 '+y(n)+'H354" stroke="'+(n===17?'#935e39':'#cadae0')+'" stroke-dasharray="3 3"/><text x="30" y="'+(y(n)+3)+'" text-anchor="end">'+n+'</text>').join("")+'<text x="5" y="10">m/s</text><text x="35" y="110">0시간</text><text x="352" y="110" text-anchor="end">'+num(end)+'시간</text></g>'+path(comparison,aInk,true)+path(points,bInk,false)+'<path d="M'+atX+' 14V96" stroke="#256875" stroke-width="1.5"/>'+mark(here,bInk)+mark(there,aInk)+'</svg>';
    const timeline=comparison.length>points.length?comparison:points;
    const index=observed?idxAt(nowRecord.p,histElapsed):Math.min(timeline.length-1,Math.round(h/m.STEP));
    const read=p=>p?.wind==null?"추적 끝":windText(p.wind)+" m/s";
    const text=comparison.length?"A "+read(there)+" / B "+read(here)+" · 점선 A, 실선 B":
      (here?.wind==null?"풍속 미기록":read(here))+" · "+(observed?"관측점 사이를 이어 그렸어.":"가로는 시간, 세로는 바람의 세기야.");
    show(observed?nowRecord.name+"의 실제 풍속":comparison.length?"A·B 풍속 그래프":"내가 따라간 바람",'<div class="wind-profile">'+svg+'</div><p>'+
      (observed?date(nowRecord.p[index][0]):num(timeline[index].time)+"시간")+" · "+text+
      '</p>',btn("profilePrev","이전",index===0?"disabled":"")+btn("profilePeak","가장 센 때",peak?"":"disabled")+btn("profileNext","다음",index===timeline.length-1?"disabled":"")+btn("profileMap","지도 보기"));
    return {points:timeline,peak,index};
  }
  function resetRun(){
    run=m.fresh();result=m.compute(run);base=null;alt=null;pair=null;hasSeed=false;chosenSeed=false;
    h=0;mineH=0;variant=0;seeds=[];fleet=[];placingExtra=false;pin=null;
  }
  function startSchool(fresh=false) {
    if(dialog)closeSheet(false);
    if(!school&&mode==="mine")save();
    schoolEntry=true;
    const progress=[...medal];
    if(fresh||!loadSaved(schoolKey)){resetRun();school={step:"seed",weather:null};}
    medal=progress;
    mode="watch";
    switchMode("mine");
  }
  function leaveSchool(next){
    const progress=[...medal];
    save();
    school=null;
    resetRun();
    loadSaved();
    medal=progress;
    mode="watch";
    switchMode(next);
  }
  function schoolTarget(){
    return school.step==="birth" ? result.events.find(event=>event.key==="birth")?.h ?? result.end : timelineEnd();
  }
  function schoolPlay(){
    if(playing){playing=false;save();paint();return;}
    if(school.step==="seed"){restartSeed(pacificSeed,"pacific-turn");return;}
    if(school.step==="weather"){editConditions();return;}
    if(h>=timelineEnd()&&alt){replayComparison();return;}
    msg="";playing=true;paint();
  }
  function schoolEvidence(){
    const {hour,a,b}=schoolFinding();
    playing=false;
    homeCamera=false;
    fitMaps([a,b,{lon:a.lon-4,lat:a.lat-3},{lon:b.lon+4,lat:b.lat+3}],true);
    setHour(hour);
  }
  function editConditions(side="B"){
    if(!hasSeed||mode!=="mine"||school&&["seed","birth"].includes(school.step))return;
    editSide=side;
    draft=pair?{A:[...pair.A],B:[...pair.B]}:{A:["","",""],B:school?["cool","",""]:["","",""]};
    openSheet("conditions");
  }
  function applyLevers(){
    if(dialog!=="conditions"||!draft.A.some((type,i)=>type!==draft.B[i]))return;
    const reference=alt??result;
    const hour=pair?.hour??limit(h,0,Math.max(0,Math.min(reference.end,result.end)-m.STEP));
    const target=m.at(reference,hour+9);
    const position=pair?.spot??(target.env.land
      ? reference.frames.slice(Math.round(hour/m.STEP),Math.round((hour+20)/m.STEP))
        .filter(frame=>!frame.env.land).sort((a,b)=>Math.abs(a.h-hour-9)-Math.abs(b.h-hour-9))[0]??run.seed
      : target);
    const spot={lon:position.lon,lat:position.lat};
    function withRecipe(previous,recipe){
      let updated={...previous,actions:previous.actions.filter(a=>!a.lever)};
      for(const type of recipe.filter(Boolean)){
        if(updated.actions.some(a=>a.type===type&&a.h===hour&&Math.abs(a.lon-spot.lon)<.002&&Math.abs(a.lat-spot.lat)<.002))continue;
        const next=m.intervene(updated,hour,type,spot.lon,spot.lat);
        const before=new Set(updated.actions);
        updated={...next,actions:next.actions.map(a=>before.has(a)?a:{...a,lever:true})};
      }
      return updated;
    }
    base=withRecipe(base??run,draft.A);
    run=withRecipe(run,draft.B);
    pair={hour,spot,A:draft.A,B:draft.B};
    alt=m.compute(base);
    result=m.compute(run);
    rebuildFleet();
    h=hour;windField="B";splitMaps=true;
    if(school)school.step="ending";
    version++;
    closeSheet(false);
    replayComparison();
  }
  function replayComparison(){
    if(dialog)closeSheet(false);
    homeCamera=false;
    fitMaps([...alt.frames,...result.frames],true);
    msg="";
    setHour(school||pair?checkpoint():0);
    playing=true;
    paint();
  }
  function branch(){
    pair=null;base=run;alt=result;run={...run,actions:run.actions.filter(a=>a.h<=h)};seeds=seeds.filter(s=>s.hour<=h);result=m.compute(run);rebuildFleet();windField="B";tool="cool";msg="B가 준비됐어. 찬물을 놓을 앞바다를 톡 누르거나 ‘도구’를 열어 봐.";version++;closeSheet(false);fitMaps([...alt.frames,...result.frames],true);paint();save();
  }
  function nextStory(step){
    storyIndex=limit(step,0,guide.length-1);storySec=0;h=guide[storyIndex][2];if(storyIndex===guide.length-1)playing=false;paint();
  }
  function actions(action){
    if(action==="schoolMission"){startSchool();return;}
    if(action==="observed"||action==="schoolObserved"){
      openObserved();
      if(action==="schoolObserved")$('.header-actions [data-act="schoolMission"]').focus({preventScroll:true});
      return;
    }
    if(action==="mapMode"&&alt){
      splitMaps=!splitMaps;
      fitMaps([...alt.frames,...result.frames],true);
      paint();
      return;
    }
    if(action==="windA"||action==="windB"){const side=action.at(-1);if(splitMaps)editConditions(side);else{windField=side;paint();}return;}
    if(action==="conditions"){editConditions();return;}
    if(action==="showGraph"){if(hasSeed)openSheet("profile");return;}
    if(action==="restartExperiment"){openSheet("experimentReset");return;}
    if(action==="resetExperiment"&&dialog==="experimentReset"){
      if(school)startSchool(true);
      else{closeSheet(false);resetRun();mode="watch";switchMode("mine");}
      return;
    }
    if(action==="applyLevers"){applyLevers();return;}
    if(dialog==="conditions"&&(action.startsWith("editSea/")||action.startsWith("lever/"))){
      const [,id,value]=action.split("/");
      if(action.startsWith("editSea/"))editSide=id;
      else draft[editSide][Number(id)]=value;
      sheetContent();
      $(".sheet").querySelector('[data-act="'+action+'"]')?.focus({preventScroll:true});
      return;
    }
    if(action==="freeExperiment"){openSheet(school?"schoolFree":"tools");return;}
    if(action==="playExperiment"){
      if(school)schoolPlay();
      else if(!playing&&alt&&h>=timelineEnd())replayComparison();
      else actions("play");
      return;
    }
    if(action==="experimentStep"){
      if(school?.step==="answer"){lessonMsg="";schoolEvidence();openSheet("schoolAnswer");}
      else actions("jump");
      return;
    }
    if(school){
      if(action==="menu"){openSheet("schoolMenu");return;}
      if(action==="schoolKeep"){closeSheet();return;}
      if(action==="schoolSay"){closeSheet(false);window.badaNarrator?.speak(out("say").textContent);return;}
      if(action==="play"){schoolPlay();return;}
      if(action==="jump"){
        if(alt&&["answer","done"].includes(school.step)){replayComparison();return;}
        if(school.step==="birth"||school.step==="ending"){msg="";setHour(schoolTarget());}
        return;
      }
      if(action==="action4"&&alt){editConditions();return;}
      if(action==="schoolEvidence"){schoolEvidence();return;}
      if(action==="action3"||action==="schoolFree"){openSheet("schoolFree");return;}
      if(action==="schoolExit"){leaveSchool("mine");return;}
      if(action==="schoolRestart"){startSchool(true);return;}
      if(action==="schoolHome"){root.dispatchEvent(new window.CustomEvent("voyage-home"));return;}
      if((action==="schoolGuess/yes"||action==="schoolGuess/no")&&dialog==="schoolAnswer"){
        if(action.endsWith("/no")){lessonMsg="두 계기의 풍속을 비교해 봐. 숫자가 작을수록 바람이 약해.";sheetContent();return;}
        medal[4]=true;
        school.step="done";
        root.dispatchEvent(new window.CustomEvent("voyage-complete",{detail:{peak:Math.max(result.frames.at(-1).peak,alt.frames.at(-1).peak),h:schoolTarget()}}));
        save();openSheet("schoolStamp");return;
      }
    }
    if(action==="watch"||action==="mine"){if(mode!==action)switchMode(action);return;}
    if(action==="close"){if(dialog==="reseed"||dialog==="place"&&tool==="seed"&&hasSeed){placingExtra=false;tool="inspect";}closeSheet();return;}
    if(action==="play"){
      if(mode==="mine"&&!hasSeed){tool="seed";openSheet("place");return;}if(h>=timelineEnd()){if(mode==="watch")nextStory(0);else setHour(0);}
      playing=!playing;msg="";paint();return;
    }
    if(action==="jump"){
      msg="";if(mode==="watch"){nextStory(storyIndex+1);return;}playing=false;
      if(mode==="mine"&&!hasSeed){tool="seed";openSheet("place");return;}
      if(mode==="observed"){const i=Math.min(nowRecord.p.length-1,idxAt(nowRecord.p,histElapsed)+1);setHour(nowRecord.p[i][0]-nowRecord.p[0][0]);}else setHour(h+6);return;
    }
    if(action==="action3"){if(mode==="observed")openObserved();else if(mode==="mine")openSheet("tools");else{lessonId=Math.min(3,Math.max(0,storyIndex-1));choice=0;seen=-1;quiz=false;lessonMsg="";openSheet("lesson");}return;}
    if(action==="action4"){if(mode==="watch")switchMode("mine");else if(mode==="observed")openSheet("historyMenu");else openSheet("compare");return;}
    if(action==="zoomIn"||action==="zoomOut"){map.zoom(action==="zoomIn"?.75:1.36);return;}
    if(action==="fit"||action==="whole"){if(dialog&&!hud)closeSheet(false);if(mode==="observed")fitObservedTrack();else if(mode==="watch")map.fit(story.frames);else if(hasSeed)fitMaps(result.frames.slice(0,Math.round(h/m.STEP)+1).concat(alt?alt.frames.slice(0,Math.round(h/m.STEP)+1):[],fleetAt(h).flatMap(x=>x.track)),Boolean(alt));else map.center(134,22,48);paint();return;}
    if(action==="prevPage"||action==="nextPage"){pageNo+=action==="nextPage"?1:-1;sheetContent();return;}
    if(["menu","display","journal","sources","missions","records","historyMenu","tools","compare","resetAsk","grade"].includes(action)){if(action==="tools"&&mode!=="mine")switchMode("mine");if(action==="grade")lessonMsg="";openSheet(action);return;}
    if(action.startsWith("tool/")){placingExtra=false;tool=action.split("/")[1];if(tool==="seed"&&hasSeed){tool="inspect";openSheet("reseed");return;}openSheet("place");return;}
    if(action==="profile"){openSheet("profile");return;}
    if(["profilePrev","profileNext","profilePeak","profileMap"].includes(action)){
      if(action==="profileMap"){closeSheet(false);return;}
      const g=windProfile(),i=limit(g.index+(action==="profilePrev"?-1:1),0,g.points.length-1),t=action==="profilePeak"?g.peak?.time:g.points[i].time;
      if(t!=null){playing=false;setHour(t);sheetContent();}return;
    }
    if(action==="rerunTrack"){closeSheet(false);setHour(0);playing=true;msg="";paint();return;}
    if(action==="worldRoom"){if(window.parent!==window&&window.frameElement?.classList.contains("voyage-frame")){root.dispatchEvent(new window.CustomEvent("voyage-world"));}else openSheet("worldRoom");return;}
    if(action==="windKey"){openSheet("windKey");return;}
    if(action==="fleet"){openSheet("fleet");return;}
    if(action==="addSeed"){placingExtra=true;tool="seed";openSheet("place");return;}
    if(action.startsWith("seekStorm/")){const id=Number(action.split("/")[1]);const frame=id===1?current():fleetAt(h).find(x=>x.id===id)?.frame;if(frame){closeSheet(false);homeCamera=false;map.goTo(frame);pin=null;msg=id+"번 · "+frame.stage+" · "+windText(frame.wind)+"m/s · "+coords(frame);paint();}return;}
    if(action==="confirmSeed"){placingExtra=false;tool="seed";openSheet("place");return;}
    if(action==="placeMap"){
      closeSheet(false);msg=tool==="seed"?"새 씨앗을 놓을 바다 한 곳을 눌러 줘.":tool==="inspect"?"날씨가 궁금한 곳을 눌러 줘.":w.marks[tool][0]+" 도구를 놓을 곳을 지도에서 눌러 줘.";paint();return;
    }
    if(action==="placeAhead"||action==="placeHere"){
      const s=current(),flow=w.flow(s.lon,s.lat,h,run);let p;
      if(tool==="seed"&&placingExtra)p=action==="placeHere"?{lon:151,lat:13}:{lon:146,lat:19};else if(!hasSeed||tool==="seed")p=action==="placeHere"?{lon:150,lat:14}:{lon:139,lat:16};
      else if(action==="placeHere")p=s;else{const lead=18;p={lon:s.lon+flow.u*3.6*lead/(111*Math.max(.45,Math.cos(s.lat*w.rad))),lat:s.lat+flow.v*3.6*lead/111};}
      closeSheet(false);apply(tool,p);return;
    }
    if(action==="wind"){showWind=!showWind;sheetContent();paint();return;}
    if(action==="speed"){const options=[1,3,6,12];speed=options[(options.indexOf(speed)+1)%options.length];sheetContent();return;}
    if(action==="colors"){pageNo=1;sheetContent();return;}
    if(action.startsWith("layer/")){layer=action.split("/")[1];closeSheet();return;}
    if(action==="histBranchAsk"){openSheet("histBranchAsk");return;}
    if(action==="historicBranch"){
      const idx=idxAt(nowRecord.p,histElapsed),p=nowRecord.p[idx];const n={lon:p[1],lat:p[2],wind:p[3],id:nowRecord.id};
      if(p[5]===1&&p[3]>=17){launchBirth(n,false);msg=nowRecord.name+" 관측 위치와 풍속으로 새 모형을 시작했어.";paint();}
      else if(!w.isLand(p[1],p[2])&&p[2]>=0&&p[2]<=55&&p[1]<180){launchBirth(null,false,{lon:p[1],lat:p[2]});msg="관측 위치에 새 구름 씨앗을 놓았어. 앞으로의 날씨는 모형이야.";paint();}
      else{closeSheet(false);msg="이 기록은 내 실험 바다 밖이나 육지에 있어. 시간 막대에서 앞선 관측점을 골라 줘.";paint();}
      return;
    }
    if(action==="makeBranch"){branch();return;}
    if(action==="branchTools"){openSheet("tools");return;}
    if(action==="needSeed"){switchMode("mine");return;}
    if(action.startsWith("gradeGuess/")){
      if(action.endsWith("/no")){lessonMsg="계기에서 더 큰 바람 값을 다시 살펴봐.";sheetContent();return;}
      const finished=[m.at(result,h),m.at(alt,h)].some(f=>f.ended&&f.born!==null);
      if(!finished){lessonMsg="두 바람을 잘 읽었어. 시간 막대로 한 항해의 소용돌이가 풀릴 때까지 보고 다시 기록해 줘.";sheetContent();return;}
      if(!medal[3]){lessonMsg="어느 바람이 더 셌는지 찾았어! 네 항해 기록에 남겼어. 앞의 네 미션 도장을 모으면 마지막 도장도 받을 수 있어.";lessonId=4;openSheet("stamp");return;}
      medal[4]=true;root.dispatchEvent(new window.CustomEvent("voyage-complete",{detail:{peak:m.at(result,h).peak,h}}));lessonId=4;lessonMsg="네가 만든 태풍을 소멸까지 따라가고 바다 한 곳을 바꿨을 때의 차이를 찾아냈어.";save();openSheet("stamp");return;
    }
    if(action.startsWith("record/")){const record=records.find(x=>x.id===action.split("/")[1]);if(record)openObserved(record);return;}
    if(action.startsWith("reset/")){const season=Number(action.split("/")[1]);seeds=[];fleet=[];placingExtra=false;variant=(variant+1)%13;run=m.fresh(139,16,variant,season);result=m.compute(run);h=0;mineH=0;base=null;alt=null;pair=null;hasSeed=false;chosenSeed=false;switchMode("mine");return;}
    if(action.startsWith("mission/")){const id=Number(action.split("/")[1]);if(id>0&&!medal[id-1])return;if(id===4){switchMode("mine");msg="미션 5 · 씨앗을 태풍으로 키우고, 앞바다 하나를 바꿔 끝까지 따라가 보자.";paint();return;}
      lessonId=id;choice=0;seen=1;quiz=false;lessonMsg="";openSheet("lesson");return;}
    if(action.startsWith("choice/")){const val=Number(action.split("/")[1]),l=lessons[lessonId];if(quiz){
        if(val!==l.ok){lessonMsg="그림을 다시 떠올려 봐. "+l.hint;sheetContent();return;}
        medal[lessonId]=true;lessonMsg=l.why;save();openSheet("stamp");return;}
      choice=val;if(seen!==-1)seen|=1<<val;sheetContent();return;
    }
    if(action==="lessonQuiz"){if(seen!==3)return;quiz=true;lessonMsg="";sheetContent();return;}
    if(action==="lessonView"){quiz=false;lessonMsg="";sheetContent();return;}
    if(action==="tell"){closeSheet(false);window.badaNarrator?.speak(out("say").textContent);return;}
    if(action==="full"){
      const panel=root.querySelector(".lab");if(document.fullscreenElement||document.webkitFullscreenElement){const leave=document.exitFullscreen??document.webkitExitFullscreen;leave?.call(document);return;}
      const fn=panel.requestFullscreen??panel.webkitRequestFullscreen;if((document.fullscreenEnabled||document.webkitFullscreenEnabled)&&fn){try{const p=fn.call(panel);p?.catch?.(()=>openSheet("fullHelp"));}catch{openSheet("fullHelp");}}else openSheet("fullHelp");return;
    }
    if(action==="singleOpen"||action==="singleFile"){downloadSource(action==="singleOpen"?"open":"html");return;}
    if(action==="sourceZip"){downloadSource();return;}
  }
  root.addEventListener("click",e=>{const button=e.target.closest("[data-act]");if(button&&!button.disabled)actions(button.dataset.act);});
  root.addEventListener("keydown",e=>{if(!dialog)return;if(e.key==="Escape"){e.preventDefault();closeSheet();}if(e.key==="Tab"&&!hud){const buttons=all('.sheet button:not([disabled]), .sheet a[href]');if(!buttons.length)return;if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}}});
  const range=$('[data-range="time"]');range.addEventListener("input",()=>{playing=false;msg="";if(mode==="observed")setHour(nowRecord.p[Number(range.value)][0]-nowRecord.p[0][0]);else setHour(Number(range.value));if(dialog==="profile")windProfile();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){playing=false;save();paint();}});
  window.addEventListener("pagehide",save);
  let prev=0,sub=0;function tick(t){
    const dt=prev?Math.min(.22,(t-prev)/1000):0;prev=t;
    if(playing&&(!dialog||hud)&&!document.hidden){
      if(mode==="watch"){
        storySec+=dt;const scene=guide[storyIndex];if(storySec>=scene[3]){if(storyIndex===guide.length-1){playing=false;paint();}else nextStory(storyIndex+1);}
        else{const n=guide[storyIndex+1]?.[2]??scene[2],tim=limit(Math.round((scene[2]+(n-scene[2])*storySec/scene[3])/m.STEP)*m.STEP,0,story.end);if(tim!==h)setHour(tim,true);}
      }else{
        const pace=school ? school.step==="birth" ? Math.max(3,schoolTarget()/3.5) :
          Math.max(5,(schoolTarget()-checkpoint())/10) : speed;
        sub+=dt*pace;
        if(sub>=m.STEP){
          const inc=Math.floor(sub/m.STEP)*m.STEP;sub-=inc;msg="";
          setHour((mode==="observed"?histElapsed:h)+inc,true);
        }
      }
    }else sub=0;
    if(root.isConnected)requestAnimationFrame(tick);
  }
  map.fit(story.frames);paint();requestAnimationFrame(tick);
  function launchBirth(input,own=true,freshPoint=null){
    const next=input?m.fromBirth(input):freshPoint?m.fresh(freshPoint.lon,freshPoint.lat):null;
    if(!next||!validRun(next))return false;
    if(dialog)closeSheet(false);switchMode("mine");seeds=[];fleet=[];placingExtra=false;run=next;result=m.compute(run);base=null;alt=null;pair=null;h=0;mineH=0;hasSeed=true;chosenSeed=own;
    pin=null;tool="inspect";version++;playing=true;msg="";map.center(run.seed.lon-4,run.seed.lat+3,38);paint();save();return true;
  }
  return {useSchoolProgress(completed){medal=medal.map((_,i)=>completed.includes(i+1));save();},startFromBirth:launchBirth,mode:()=>mode,paint,openSheet,actions,inspect:()=>({h,playing,mode,hasSeed,run,base,seeds:seeds.map(s=>({...s})),medal:[...medal],guide:storyIndex}),destroy:()=>{playing=false;window.badaNarrator?.stop();map.destroy();otherMap.destroy();}};
}

