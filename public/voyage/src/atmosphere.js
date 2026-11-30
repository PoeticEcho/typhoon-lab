function weatherField(rings) {
  const marks = {
    warm:["따뜻한 물","수온",570],cool:["찬물","수온",570],moist:["촉촉한 공기","공기",670],dry:["마른 공기","공기",670],
    calm:["위아래 바람 맞추기","바람",650],shear:["위쪽 바람 바꾸기","바람",650],high:["고기압","기압",850],low:["저기압","기압",850],
    rise:["상승 기류","구름",510],sink:["하강 기류","구름",510],warmAir:["따뜻한 아래 공기","공기",510],coldAir:["찬 아래 공기","공기",510],
    unstable:["구름 잘 솟는 공기","구름",550],stable:["구름 눌리는 공기","구름",550]
  };
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const rad=Math.PI/180;
  const km=(a,b)=>{const dLat=(b.lat-a.lat)*rad,dLon=(b.lon-a.lon)*rad;const v=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLon/2)**2;return 12742*Math.asin(Math.sqrt(clamp(v,0,1)));};
  const polys=rings.map(ring=>({ring,left:Math.min(...ring.map(p=>p[0])),right:Math.max(...ring.map(p=>p[0])),bottom:Math.min(...ring.map(p=>p[1])),top:Math.max(...ring.map(p=>p[1]))}));
  function isLand(lon,lat){
    for(const poly of polys){if(lon<poly.left||lon>poly.right||lat<poly.bottom||lat>poly.top)continue;
      let inside=false;const ring=poly.ring;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>lat)!==(b[1]>lat)&&lon<(b[0]-a[0])*(lat-a[1])/(b[1]-a[1])+a[0])inside=!inside;}
      if(inside)return true;
    } return false;
  }
  function weight(effect,lon,lat,h){
    const age=h-effect.h;if(age<0)return 0;
    const dx=(lon-effect.lon)*111*Math.cos((lat+effect.lat)*rad/2),dy=(lat-effect.lat)*111;
    const radius=marks[effect.type][2];
    const r=(dx*dx+dy*dy)/(radius*radius);
    return r>4?0:Math.exp(-1.45*r-age/120);
  }
  function flow(lon,lat,h,run){
    const sign=lat<0?-1:1,phi=Math.abs(lat),jitter=run.variant*0.48;
    let u=-7.9+clamp(phi-24,0,23)*.96+1.12*Math.sin((lon-130)*.112+(h+(run.offset||0))*.009+jitter);
    let v=sign*(3.38+.19*clamp(phi-15,0,30)+.78*Math.cos((lon-123)*.139-(h+(run.offset||0))*.009+jitter));
    if(run.scenario==="pacific-turn"){
      // This teaching setup puts the shift from easterly to westerly steering winds nearer Taiwan.
      const smooth=t=>{const q=clamp(t,0,1);return q*q*(3-2*q);};
      const turn=smooth((phi-21.5)/6.5);
      u=-7+19*turn+.55*Math.sin((lon-130)*.24);
      v=sign*(5.3*(1+.22*turn)-smooth((phi-33)/5));
    }
    for(const a of run.actions){if(a.type!=="high"&&a.type!=="low")continue;const w=weight(a,lon,lat,h);if(w<.002)continue;
      const dx=(lon-a.lon)*111*Math.cos(lat*rad),dy=(lat-a.lat)*111,r=Math.max(110,Math.hypot(dx,dy));
      const s=a.type==="high"?1:-1;u+=s*w*(sign*dy/r*10+dx/r*1.3);v+=s*w*(-sign*dx/r*10+dy/r*1.3);
    }return {u,v};
  }
  function local(lon,lat,h,run){
    const phi=Math.abs(lat),j=run.variant*.47;
    let temp=29.75-.14*Math.max(0,phi-16)-.032*Math.max(0,phi-26)**1.69+.55*Math.cos((lon-136)*.14+j)+run.season;
    let humidity=76-.58*Math.max(0,phi-24)+3*Math.sin((lon-130)*.13-j)+2*Math.cos(lat*.16);
    let shear=4.3+.57*Math.max(0,phi-21)+1.35*(1+Math.sin((lon+lat)*.11+j));
    let pressure=1011+1.8*Math.sin(lon*.14-.4*lat+j),lift=0;
    for(const a of run.actions){const w=weight(a,lon,lat,h);if(!w)continue;
      switch(a.type){
        case "warm":temp+=(32-temp)*.93*w;break;case "cool":temp+=(20-temp)*.98*w;break;
        case "moist":humidity+=(94-humidity)*w;break;case "dry":humidity+=(28-humidity)*w;break;
        case "calm":shear+=(2-shear)*w;break;case "shear":shear+=(33-shear)*w;break;
        case "high":pressure+=8*w;lift-=.09*w;break;case "low":pressure-=8*w;lift+=.13*w;break;
        case "rise":case "unstable":lift+=.27*w;break;case "sink":case "stable":lift-=.38*w;break;
        case "warmAir":lift+=.16*w;break;case "coldAir":lift-=.18*w;break;
      }
    }
    return {temp:clamp(temp,10,34),humidity:clamp(humidity,16,99),shear:clamp(shear,.5,42),pressure:clamp(pressure,980,1040),lift:clamp(lift,-.65,.5),land:isLand(lon,lat),...flow(lon,lat,h,run)};
  }
  function surface(lon,lat,h,run,storm,bg=flow(lon,lat,h,run)){
    if(!storm||storm.ended)return bg;
    const dx=(lon-storm.lon)*111*Math.cos((lat+storm.lat)*rad/2),dy=(lat-storm.lat)*111;
    const r=Math.max(.8,Math.hypot(dx,dy)),eye=storm.closed?clamp(82-.72*storm.wind,34,83):110;
    const falloff=clamp((storm.radiusKm??360)*1.35,140,610);
    const strength=storm.wind*(r<eye?r/eye:(eye/r)**.69)*Math.exp(-Math.max(0,r-115)/falloff);
    const sign=storm.lat<0?-1:1,alpha=storm.closed?.22:.53;
    const fraction=1-Math.exp(-r/(eye*1.5));
    return {u:bg.u*fraction+strength*(-sign*dy/r-alpha*dx/r),v:bg.v*fraction+strength*(sign*dx/r-alpha*dy/r)};
  }
  function combined(lon,lat,h,run,storms){
    const background=flow(lon,lat,h,run);
    let u=background.u,v=background.v;
    for(const storm of storms){
      if(!storm||storm.ended)continue;
      const localWind=surface(lon,lat,h,run,storm,background);
      u+=localWind.u-background.u;v+=localWind.v-background.v;
    }
    return {u,v};
  }
  return {marks,clamp,rad,km,isLand,weight,local,flow,surface,combined};
}

