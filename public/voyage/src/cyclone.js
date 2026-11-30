function cycloneModel(w) {
  const STEP=.5,limit=216;
  const fresh=(lon=139,lat=16,variant=0,season=0)=>({version:1,seed:{lon,lat},variant,season,actions:[]});
  function intervene(run,h,type,lon,lat){
    if(!Object.hasOwn(w.marks,type)||![h,lon,lat].every(Number.isFinite))return run;
    const a={h:w.clamp(Math.round(h/STEP)*STEP,0,limit),type,lon,lat};
    const actions=run.actions.filter(o=>!(o.h===a.h&&o.type===a.type&&Math.abs(o.lon-lon)<.002&&Math.abs(o.lat-lat)<.002));
    return {...run,actions:[...actions,a].sort((x,y)=>x.h-y.h)};
  }
  function variables(s,run){
    const e=w.local(s.lon,s.lat,s.h,run);
    const heat=w.clamp((e.temp-24)/5.6,0,1.24),moist=w.clamp((e.humidity-43)/34,0,1.17),shear=w.clamp((26-e.shear)/17,.035,1);
    const support=w.clamp(heat*moist*shear+e.lift,0,1.19);
    const spin=w.clamp((Math.abs(s.lat)-1)/9,0,1);
    return {e,support,spin};
  }
  function frame(s,run){
    const {e}=variables(s,run);
    return {...s,env:e,pressure:Math.round(e.pressure-(s.closed?.018:.006)*s.wind*s.wind),
      stage:s.ended?(s.born!==null?"소멸":"씨앗이 흩어짐"):!s.closed?"구름 씨앗":s.wind<17?"열대저압부":s.trend<-.18?"약해지는 태풍":s.trend>.18?"자라는 태풍":"태풍",
      reason:e.land?"육지":e.shear>17?"위아래 바람 차이":e.humidity<59?"마른 공기":e.temp<26.5?"서늘한 바다":s.trend<-.18?"주변 조건의 변화":"따뜻하고 촉촉한 바다"};
  }
  function cloudExtent(wind,org,e){
    const moisture=w.clamp((e.humidity-42)/34,0,1);
    const disruption=w.clamp((e.shear-8)/34,0,.48);
    return (105+5.4*wind+88*org)*(.64+.36*moisture)*(1-disruption)*(e.land?.81:1);
  }
  function event(events,s,key,title,detail){events.push({h:s.h,lon:s.lon,lat:s.lat,wind:s.wind,key,title,detail});}
  function compute(run){
    let s={h:0,lon:run.seed.lon,lat:run.seed.lat,wind:3.7,org:.13,closed:false,ended:false,born:null,peak:3.7,peakAt:0,lowHours:0,trend:0,km:0};
    if(run.birth){s={...s,wind:run.birth.wind,org:.94,closed:true,born:0,peak:run.birth.wind};}
    s.radiusKm=cloudExtent(s.wind,s.org,variables(s,run).e);
    const events=[],frames=[frame(s,run)];let wasLand=frames[0].env.land,everWeak=false,rebound=false;
    event(events,s,run.birth?"birth":"seed",run.birth?"태풍이 태어났어":"구름 씨앗을 찾았어",run.birth?"네 실험에서 자란 태풍을 따라가자.":"바다에서 모인 구름을 지켜보자.");
    for(let t=STEP;t<=limit&&!s.ended;t+=STEP){
      const prev=s;const {e,support,spin}=variables(prev,run);
      const org=e.land?Math.max(0,prev.org-.022*STEP):w.clamp(prev.org+(.136*support*spin-.044)*STEP,0,1);
      const closed=prev.closed||(org>=.64&&!e.land&&Math.abs(prev.lat)>=4&&t>=5);
      const potential=e.land?4.5:closed?w.clamp(5+52*support,4,69):3+7*org;
      const tau=e.land?10.5:potential>prev.wind?(closed?20:9):support<.12?13:20;
      const wind=w.clamp(prev.wind+(potential-prev.wind)*(1-Math.exp(-STEP/tau)),0,75);
      const moveFactor=closed?1:.63;
      const u=e.u*moveFactor-(closed?.65:.15);
      const v=e.v*moveFactor+(prev.lat<0?-1:1)*(closed?.42:.10);
      const lat=w.clamp(prev.lat+v*3.6*STEP/111,-76,76);
      const lon=prev.lon+u*3.6*STEP/(111*Math.max(.25,Math.cos((lat+prev.lat)*w.rad/2)));
      const lowHours=closed&&wind<10?prev.lowHours+STEP:0;
      const ended=Boolean(closed?(lowHours>=8&&(prev.peak>=17||t>40)):t>=42&&org<.25);
      const delta=(wind-prev.wind)/STEP;
      const extent=cloudExtent(wind,org,e)*(1-.45*w.clamp(lowHours/8,0,1));
      const radiusKm=prev.radiusKm+(extent-prev.radiusKm)*(1-Math.exp(-STEP/5));
      s={...prev,h:t,lon,lat,org,closed,wind,radiusKm,trend:prev.trend*.84+delta*.16,lowHours,ended,
        born:prev.born===null&&closed&&wind>=17?t:prev.born,peak:Math.max(prev.peak,wind),peakAt:wind>prev.peak?t:prev.peakAt,
        km:prev.km+w.km(prev,{lon,lat})};
      const now=frame(s,run);frames.push(now);
      if(!prev.closed&&closed)event(events,s,"organize","구름이 한곳에 모였어","중심을 도는 바람이 이어져 열대저압부가 됐어.");
      if(prev.born===null&&s.born!==null)event(events,s,"birth","태풍이 태어났어","중심 부근의 모형 최대풍속이 초속 17m에 닿았어.");
      if(prev.wind<33&&wind>=33)event(events,s,"strong","소용돌이가 더 힘차졌어","바다에서 열과 수증기를 계속 공급받았어.");
      if(run.scenario==="pacific-turn"&&s.born!==null){
        if(e.u<=.65&&now.env.u>.65)event(events,s,"recurve","대만 동쪽에서 방향을 틀었어","태풍을 밀던 주변 바람이 바뀌면서 동북쪽으로 움직이기 시작했어.");
        if(prev.lon<138&&s.lon>=138&&s.lat>31&&s.lat<37&&!now.env.land&&wind>=17)
          event(events,s,"pacific","일본 남쪽 해상을 스쳐 가요","태풍 중심은 일본 남쪽 바다를 지나 북동쪽으로 이어져.");
      }
      if(now.env.land&&!wasLand)event(events,s,"land","육지에 닿았어","바다의 열 공급이 줄고 지면 마찰이 커져.");
      if(!now.env.land&&wasLand)event(events,s,"sea","다시 바다로 나왔어","구름의 회전이 남아 있으면 다시 자랄 수도 있어.");
      if(s.born!==null&&!everWeak&&s.peak-wind>=2.5&&s.trend<-.12){everWeak=true;event(events,s,"weaker","바람이 약해졌어","지금 지난 곳은 "+now.reason+" 영향이 커.");}
      if(everWeak&&!rebound&&s.trend>.3&&wind>18){rebound=true;event(events,s,"recover","다시 강해졌어","따뜻하고 촉촉한 공기가 회전하는 구름을 다시 키웠어.");}
      if(s.born!==null&&prev.wind>=17&&wind<17){event(events,s,"below","열대저압부가 됐어","태풍 기준 아래로 약해졌지만 구름과 바람은 남아 있어.");}
      if(ended)event(events,s,"end",s.born===null?"씨앗이 흩어졌어":"소용돌이가 풀렸어",s.born===null?"다른 위치나 조건으로 한 번 더 실험해 봐.":"이 실험에서 열대 소용돌이의 추적이 끝났어.");
      wasLand=now.env.land;
    }
    return {frames,events,end:frames.at(-1).h};
  }
  function at(result,h){return result.frames[Math.max(0,Math.min(result.frames.length-1,Math.round(h/STEP)))];}
  function fromBirth(input){if(!input||![input.lon,input.lat,input.wind].every(Number.isFinite)||input.wind<17)return null;return {...fresh(input.lon,input.lat,input.variant??0,input.season??0),birth:{wind:input.wind},origin:input.id??null,actions:input.actions??[]};}
  return {STEP,limit,fresh,fromBirth,intervene,compute,at};
}

