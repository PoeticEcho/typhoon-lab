function drawAtlas(canvas,rings,weather,pointAction,gesture){
  const ctx=canvas.getContext("2d");
  const backdrop=document.createElement("canvas"),background=backdrop.getContext("2d");
  const clamp=weather.clamp; let width=1,height=1,ratio=1,camera={lon:131,lat:25,scale:52},state=null,dirty=true;
  let dots=[],last=0,anim=0,sequence=33071,prevKey="";
  const visuals=new Map();
  let transform=null,anchored=null;
  const labels=[[127.6,36,"대한민국"],[104,31,"중국"],[139.3,37,"일본"],[120.9,23.7,"대만"],[121,13,"필리핀"],[106.7,17,"베트남"],[143,20,"북서태평양"],[129.5,30,"동중국해"]];
  const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")??{matches:false};
  function rand(){sequence=(Math.imul(1664525,sequence)+1013904223)>>>0;return sequence/4294967296;}
  function sizes(){
    const r=canvas.getBoundingClientRect();const w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height)),d=Math.min(2,window.devicePixelRatio||1);
    if(w===width&&h===height&&ratio===d)return;width=w;height=h;ratio=d;
    for(const cv of [canvas,backdrop]){cv.width=Math.round(w*d);cv.height=Math.round(h*d);}
    dirty=true;dots=[];transform=null;
  }
  function view(){
    const cos=Math.max(.52,Math.cos(camera.lat*weather.rad)),unit=Math.min(width/Math.max(1,camera.scale*cos),height/Math.max(1,camera.scale*.7));
    if(!transform||transform.k!==unit||transform.cx!==camera.lon||transform.cy!==camera.lat||transform.w!==width||transform.h!==height){
      const degx=unit*cos,degy=unit;const d3Projection=window.d3?.geoEquirectangular?.().center([camera.lon,camera.lat]).scale(degy/weather.rad).translate([0,0]);const proj=(p)=>{if(d3Projection&&p[0]<=180){const a=d3Projection(p);return [width/2+a[0]*cos,height/2+a[1]];}return [width/2+(p[0]-camera.lon)*degx,height/2-(p[1]-camera.lat)*degy];};
      // Use the same equirectangular projection for the coastline, trajectories and hit testing.
      transform={k:unit,cx:camera.lon,cy:camera.lat,w:width,h:height,dx:degx,dy:degy,proj,
        inv:(x,y)=>({lon:camera.lon+(x-width/2)/degx,lat:camera.lat-(y-height/2)/degy})};
    }return transform;
  }
  function center(lon,lat,scale=camera.scale){
    camera={lon:clamp(lon,92,182),lat:clamp(lat,-5,64),scale:clamp(scale,12,115)};transform=null;dirty=true;dots=[];
  }
  function frameTrack(track,spaceForHud=false,origin=null,padding=0){
    if(!track?.length)return;
    const lons=track.map(p=>p.lon),lats=track.map(p=>p.lat),left=Math.min(...lons),right=Math.max(...lons),down=Math.min(...lats),up=Math.max(...lats);
    const mid=(up+down)/2,cos=Math.max(.52,Math.cos(mid*weather.rad)),spanX=Math.max(12,right-left+6),spanY=Math.max(9,up-down+5);
    if(origin){
      const startY=height*.82;
      const target=Math.min(width/(spanX*cos),Math.max(1,startY-12)/Math.max(1,up-origin.lat));
      const scale=Math.min(width/cos,height/.7)/target;
      center((left+right)/2,origin.lat+(startY-height/2)/target,scale);
      return;
    }
    const top=spaceForHud?18:0,bottom=spaceForHud?Math.min(155,height*.42):0;
    const inset=Math.min(padding,Math.min(width,height)*.16);
    const target=Math.min((width-2*inset)/(spanX*cos),Math.max(80,height-top-bottom-2*inset)/spanY);
    const scale=Math.min(width/cos,height/.7)/target;
    center((left+right)/2,mid+(top-bottom)/(2*target),scale);
  }
  function shade(e,layer){
    if(layer==="base")return "#a8e3e6";
    let sections,x;
    if(layer==="temp"){sections=[[125,181,221],[142,215,222],[153,225,208],[248,222,157],[239,178,124]];x=(e.temp-21)/11;}
    else if(layer==="water"){sections=[[234,209,169],[159,219,219],[104,172,209]];x=(e.humidity-37)/55;}
    else if(layer==="shear"){sections=[[158,228,208],[172,204,227],[166,159,213]];x=(e.shear-3)/26;}
    else{sections=[[148,177,218],[178,221,225],[242,213,163]];x=(e.pressure-998)/25;}
    const q=clamp(x,0,1)*(sections.length-1),i=Math.min(sections.length-2,Math.floor(q)),f=q-i;
    return "rgb("+sections[i].map((n,j)=>Math.round(n+(sections[i+1][j]-n)*f)).join(",")+")";
  }
  function gridBase(){
    const g=background,v=view();g.setTransform(ratio,0,0,ratio,0,0);
    g.fillStyle="#aedee3";g.fillRect(0,0,width,height);
    if(state.kind!=="history"){
      const cell=clamp(Math.min(width,height)/15,12,38);
      for(let y=0;y<height;y+=cell)for(let x=0;x<width;x+=cell){const p=v.inv(x+cell/2,y+cell/2);g.fillStyle=shade(weather.local(p.lon,p.lat,state.h,state.run),state.layer);g.fillRect(x,y,cell+1,cell+1);}
    }
    g.fillStyle="#f6edcd";g.strokeStyle="#7b9c8c";g.lineWidth=1.15;g.lineJoin="round";
    for(const ring of rings){g.beginPath();ring.forEach((p,i)=>{const [x,y]=v.proj(p);if(i)g.lineTo(x,y);else g.moveTo(x,y);});g.closePath();g.fill();g.stroke();}
    g.save();g.strokeStyle="rgba(30,81,98,.15)";g.fillStyle="#436872";g.font="500 11px system-ui,sans-serif";g.lineWidth=.7;const step=camera.scale<28?5:10;
    for(let lon=65;lon<=210;lon+=5){if(lon%step)continue;const [x]=v.proj([lon,0]);if(x<0||x>width)continue;g.beginPath();g.moveTo(x,0);g.lineTo(x,height);g.stroke();if(x>18&&x<width-85)g.fillText(lon>180?(360-lon)+"°W":lon+"°E",x+4,height-6);}
    for(let lat=-15;lat<81;lat+=5){if(lat%step)continue;const [,y]=v.proj([100,lat]);if(y<0||y>height)continue;g.beginPath();g.moveTo(0,y);g.lineTo(width,y);g.stroke();if(y>28&&y<height-20)g.fillText(Math.abs(lat)+"°"+(lat<0?"S":"N"),5,y-3);}
    g.restore();
    const used=[];
    for(const [lon,lat,label] of labels){const [x,y]=v.proj([lon,lat]);if(y<18||y>height-18)continue;
      const size=width<245?11:label==="북서태평양"?14:12;
      g.font="600 "+size+"px system-ui,sans-serif";const len=g.measureText(label).width;
      if(x<len/2+5||x>width-len/2-5)continue;
      const box=[x-len/2-3,y-11,x+len/2+3,y+3];if(used.some(b=>b[0]<box[2]&&b[2]>box[0]&&b[1]<box[3]&&b[3]>box[1]))continue;
      g.textAlign="center";g.lineJoin="round";g.strokeStyle="rgba(255,255,244,.8)";g.lineWidth=3;g.strokeText(label,x,y);g.fillStyle=label==="북서태평양"?"#387384":"#415d57";g.fillText(label,x,y);g.textAlign="left";used.push(box);
    }
    dirty=false;
  }
  function windInk(dt,storms,run){
    if(!state.wind)return;
    const v=view(),active=storms.filter(s=>!s.ended),observed=state.kind==="history";
    const vectorAt=(x,y)=>{const p=v.inv(x,y);return weather.combined(p.lon,p.lat,state.h,run,active);};
    ctx.lineCap="round";ctx.lineJoin="round";
    const spacing=clamp(Math.min(width,height)/6,29,57);
    ctx.lineWidth=1.1;ctx.strokeStyle=dt?"rgba(18,67,82,.29)":"rgba(18,67,82,.65)";ctx.beginPath();
    for(let y=spacing*.55;y<height-5;y+=spacing)for(let x=spacing*.57;x<width-5;x+=spacing){
      const vec=vectorAt(x,y),n=Math.hypot(vec.u,vec.v);
      if(n<.4)continue;
      const length=clamp(6+n*.55,7,22),ux=vec.u/n,uy=-vec.v/n,xx=x+ux*length*.5,yy=y+uy*length*.5;
      ctx.moveTo(x-ux*length*.5,y-uy*length*.5);ctx.lineTo(xx,yy);
      ctx.moveTo(xx-ux*4-uy*2.4,yy-uy*4+ux*2.4);ctx.lineTo(xx,yy);ctx.lineTo(xx-ux*4+uy*2.4,yy-uy*4-ux*2.4);
    }
    ctx.stroke();
    if(!dt)return;
    const count=clamp(Math.round(width*height/(observed?720:850)),86,observed?385:345);
    const centers=active.filter(s=>s.closed).map(s=>({xy:v.proj([s.lon,s.lat]),radius:Math.max(observed?22:0,s.radiusKm*v.dy/111)}))
      .filter(({xy:[x,y],radius:r})=>x+r>0&&y+r>0&&x-r<width&&y-r<height);
    function spawn(dot){
      dot.x=rand()*width;dot.y=rand()*height;
      if(centers.length&&rand()<(observed?.54:.38)){
        const {xy,radius}=centers[Math.floor(rand()*centers.length)],angle=rand()*Math.PI*2,r=radius*(.34+rand()*1.2);
        dot.x=xy[0]+r*Math.cos(angle);dot.y=xy[1]+r*Math.sin(angle);
      }
      dot.life=1+rand()*2.4;dot.tail.length=0;
    }
    while(dots.length<count){const dot={tail:[]};spawn(dot);dot.life*=rand();dots.push(dot);}
    const amount=3.8*dt;
    for(const dot of dots){
      dot.life-=dt;
      if(dot.life<=0||dot.x<0||dot.y<0||dot.x>width||dot.y>height)spawn(dot);
      const start=vectorAt(dot.x,dot.y);
      const flow=vectorAt(dot.x+start.u*amount/2,dot.y-start.v*amount/2);
      dot.tail.push([dot.x,dot.y]);if(dot.tail.length>16)dot.tail.shift();
      dot.x+=flow.u*amount;dot.y-=flow.v*amount;
      if(dot.tail.length<3)continue;
      const strength=clamp(Math.hypot(flow.u,flow.v)/35,0,1);
      ctx.strokeStyle=observed?(strength>.33?"#fffdf2":"#216777"):state.windField==="A"&&state.reference?"#654b80":"#175b6e";
      ctx.globalAlpha=clamp(dot.life,0,1)*(.37+strength*.48);
      ctx.lineWidth=1+strength*.65;ctx.beginPath();ctx.moveTo(...dot.tail[0]);
      for(let i=1;i<dot.tail.length;i++)ctx.lineTo(...dot.tail[i]);
      ctx.lineTo(dot.x,dot.y);ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  function linePath(points,color,dash,wide){
    if(points.length<2)return;const v=view();ctx.beginPath();points.forEach((p,i)=>{const [x,y]=v.proj([p.lon,p.lat]);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.lineWidth=wide;ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke();ctx.setLineDash([]);
  }
  function marker(p,color,r=4){if(!p)return;const [x,y]=view().proj([p.lon,p.lat]);ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1.6;ctx.strokeStyle="#fffef7";ctx.stroke();}
  function journey(track){
    if(track.length<2)return;
    const color=s=>s.ended?"#626d76":s.wind<17?"#477c81":s.wind<33?"#bc6334":"#a03561";
    let points=[track[0]],ink=color(track[1]);
    for(let i=1;i<track.length;i++){const next=color(track[i]);if(next!==ink){linePath(points,ink,[],3);points=[track[i-1]];ink=next;}points.push(track[i]);}
    linePath(points,ink,[],3);
  }
  function numberAt(s,id,ink,side=1){
    const [x,y]=view().proj([s.lon,s.lat]),bx=x+11*side;ctx.save();ctx.fillStyle=ink;ctx.beginPath();ctx.arc(bx,y-11,8.5,0,Math.PI*2);ctx.fill();ctx.lineWidth=1.25;ctx.strokeStyle="#fffdf0";ctx.stroke();ctx.textAlign="center";ctx.fillStyle="white";ctx.font="bold 11px system-ui";ctx.fillText(String(id),bx,y-7.3);ctx.restore();
  }
  function smoothStorm(s,id,dt){
    const previous=visuals.get(id);
    const ratio=dt&&previous?1-Math.exp(-dt*16):1;
    const look={...s,phase:previous?.phase??0,outerPhase:previous?.outerPhase??0};
    if(previous){
      for(const key of ["lon","lat","wind","radiusKm","org"])look[key]=previous[key]+(s[key]-previous[key])*ratio;
    }
    if(!s.ended&&dt){
      // The inner bands turn faster than the broad clouds on the fringe.
      const turnAt=(distance)=>{
        const flow=weather.surface(look.lon,look.lat+distance/111,state.h,state.run,look,{u:0,v:0});
        return -flow.u/distance * 5 * dt;
      };
      look.phase+=turnAt(Math.max(55,look.radiusKm*.23));
      look.outerPhase+=turnAt(Math.max(90,look.radiusKm*.75));
    }
    visuals.set(id,look);
    return look;
  }
  function cloud(s,ink,alpha,minRadius=s.closed?13:8){
    if(s.ended)return;
    const v=view(),[cx,cy]=v.proj([s.lon,s.lat]);
    const radius=clamp(s.radiusKm/111*v.dy,minRadius,Math.min(145,width*.41,height*.47));
    if(cx+radius*2<0||cy+radius*2<0||cx-radius*2>width||cy-radius*2>height)return;
    const strength=clamp((s.wind-8)/39,0,1),sign=s.lat<0?-1:1;
    const shear=clamp((s.env.shear-5)/32,0,.83);
    const opacity=alpha*(.42+.58*clamp((s.wind-5)/23,0,1))*(1-.59*clamp(s.lowHours/8,0,1));
    const heading=Math.atan2(-s.env.v,s.env.u);
    ctx.save();ctx.translate(cx,cy);ctx.globalAlpha=opacity;
    const haze=ctx.createRadialGradient(0,0,0,0,0,radius*1.38);
    haze.addColorStop(0,"rgba(249,252,242,.61)");
    haze.addColorStop(.60,"rgba(242,248,240,.38)");
    haze.addColorStop(1,"rgba(248,253,249,0)");
    ctx.fillStyle=haze;ctx.fillRect(-radius*1.4,-radius*1.4,radius*2.8,radius*2.8);
    if(!s.closed){
      for(let k=0;k<9;k++){
        const a=k*2.4,drift=-s.outerPhase+k*.21,offset=radius*(.1+.055*k);
        ctx.beginPath();ctx.ellipse(Math.cos(a+drift)*offset,Math.sin(a+drift)*offset*.7,radius*(.13+(k%3)*.04),radius*.13,a,0,Math.PI*2);
        ctx.fillStyle="rgba(255,254,245,.78)";ctx.fill();
      }
    }else{
      for(let arm=0;arm<3;arm++){
        const start=arm*2*Math.PI/3-(s.phase+s.outerPhase)*.5,reach=[1.10,.66,.90][arm],sweep=[4.65,3.8,4.35][arm];
        const samples=Array.from({length:28},(_,i)=>{
          const t=i/27,angle=start+sign*(t*(sweep+strength*.42)+.21*Math.sin(t*10+arm)+.21*Math.sin((s.phase-s.outerPhase)*2+t*4)*t);
          const r=radius*(.13+reach*t+.085*Math.sin(t*5+arm));
          const push=radius*t*t*shear*.74;
          return {x:Math.cos(angle)*r+Math.cos(heading)*push,y:Math.sin(angle)*r+Math.sin(heading)*push,angle,t};
        });
        ctx.beginPath();
        samples.forEach(({x,y},i)=>{
          if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        });
        ctx.lineWidth=clamp(radius*(.19+.07*strength),3,22);ctx.strokeStyle=ink;ctx.globalAlpha=opacity*.18;ctx.stroke();
        ctx.lineWidth*=.63;ctx.strokeStyle="#fffef4";ctx.globalAlpha=opacity*.39;ctx.stroke();
        samples.forEach(({x,y,angle,t},i)=>{
          const puff=radius*(.032+.082*Math.sin(t*Math.PI)+.047*Math.sin(i*2.39+arm));
          const edge=radius*.058*Math.sin(i*1.73+arm);
          ctx.beginPath();ctx.ellipse(x+Math.cos(angle)*edge,y+Math.sin(angle)*edge,Math.max(1,puff*1.62),Math.max(1,puff),angle+.9,0,Math.PI*2);
          ctx.fillStyle=i%4===0?"#c8e1e2":"#fffefa";ctx.globalAlpha=opacity*(.73-.43*t);ctx.fill();
        });
      }
      if(strength>.55&&shear<.36){
        const eye=clamp(radius*(.09+.021*(1-strength)),2.5,13);
        ctx.globalAlpha=opacity;ctx.beginPath();ctx.arc(0,0,eye,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill();
        ctx.lineWidth=clamp(eye*.54,1.6,4);ctx.strokeStyle="#fffbea";ctx.stroke();
      }
    }
    ctx.restore();
  }
  function observedCyclone(frame,dt){
    // JMA supplies the center, stage and maximum wind. Shape and flow are illustrative.
    const closed=frame.stage===1,wind=frame.wind??(closed?18:9);
    const env=weather.flow(frame.lon,frame.lat,state.h,state.run);
    return smoothStorm({...frame,wind,closed,org:closed?1:.25,lowHours:0,
      radiusKm:closed?clamp(160+wind*8,300,640):205,
      env:{...env,shear:closed?7:27}},"observed",dt);
  }
  function render(dt=0){
    if(!state||!ctx||!background)return;
    sizes();const v=view();const hGroup=state.kind==="history"?0:Math.floor(state.h/4);
    const key=[state.kind,state.layer,hGroup,state.revision].join("-");if(key!==prevKey){dirty=true;prevKey=key;}
    if(dirty)gridBase();ctx.setTransform(ratio,0,0,ratio,0,0);ctx.drawImage(backdrop,0,0,width,height);
    if(state.kind==="history"){
      const ink="#7949ac",storm=observedCyclone(state.frame,dt);
      linePath(state.all,"#596f88",[2.8,5],2.4);
      linePath(state.track,"rgba(255,251,243,.9)",[],6);
      linePath(state.track,ink,[],3.6);
      for(let i=0;i<state.track.length-1;i+=Math.max(1,Math.round(state.all.length/12)))marker(state.track[i],ink,2.9);
      cloud(storm,ink,1.2,storm.closed?32:13);
      windInk(dt,[storm],state.run);
    }else{
      const reference=state.reference?.at(-1),original=reference&&smoothStorm(reference,"A",dt);
      const primary=!state.empty&&smoothStorm(state.frame,"B",dt);
      const companions=(state.companions||[]).map(c=>({...c,look:smoothStorm(c.frame,c.id,dt)}));
      const showA=original&&state.windField==="A",aInk="#735689",bInk="#286b7a";
      const side=state.comparisonSide;
      const mainInk=side==="A"?aInk:bInk;
      const stormWind=showA?[original]:[primary,...companions.map(c=>c.look)].filter(Boolean);
      for(const a of state.run.actions){
        const since=state.h-a.h;if(since<0||since>110)continue;
        const [x,y]=v.proj([a.lon,a.lat]),r=weather.marks[a.type][2]/111*v.dy*.56;
        ctx.setLineDash([4,6]);ctx.strokeStyle=a.type==="cool"?"#37798e":a.type==="shear"?"#79518e":"#557879";ctx.lineWidth=1.25;ctx.beginPath();ctx.arc(x,y,Math.max(6,r),0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
        if(since<57){ctx.fillStyle="#fffdf1";ctx.beginPath();ctx.arc(x,y,7.5,0,Math.PI*2);ctx.fill();ctx.fillStyle="#245963";ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.fillText(a.type==="high"?"H":a.type==="low"?"L":a.type==="cool"?"찬":a.type==="shear"?"풍":"＋",x,y+3);ctx.textAlign="left";}
      }
      if(primary&&showA){cloud(primary,bInk,.5);cloud(original,aInk,.98);}
      else{
        if(original)cloud(original,aInk,.57);
        if(primary)cloud(primary,mainInk,.98);
      }
      for(const c of companions)cloud(c.look,bInk,.93);
      windInk(dt,stormWind,showA?state.referenceRun:state.run);
      linePath(state.track,"rgba(255,247,224,.84)",[],side?6:5.1);
      if(side)linePath(state.track,mainInk,[],3.7);
      else journey(state.track);
      marker(state.track[0],side?mainInk:"#ad613c",3.5);
      if(state.run.scenario==="pacific-turn"&&state.track[0]){
        const seed=state.track[0], [x,y]=v.proj([seed.lon,seed.lat]);
        if(x>9&&x<width-10&&y>16&&y<height-9){
          const textX=clamp(x,22,width-22);
          ctx.save();ctx.font="700 11px system-ui";ctx.textAlign="center";
          ctx.fillStyle="#fffaf0";ctx.fillRect(textX-18,y+9,36,16);
          ctx.fillStyle=side?mainInk:"#7c462d";ctx.fillText("출발",textX,y+20);ctx.restore();
        }
      }
      if(original){
        linePath(state.reference,"#fff8e4",[5,5],3.6);linePath(state.reference,aInk,[5,5],2.35);
        marker(original,aInk,3.8);numberAt(original,"A",aInk,-1);
      }
      for(const c of companions){linePath(c.track,"#fff6df",[],4.8);journey(c.track);marker(c.look,bInk,3.3);numberAt(c.look,c.id,bInk);}
      if(primary){marker(primary,original||side?mainInk:"#7c462d",primary.ended?4.7:3);
        if(original||side||state.hasFleet)numberAt(primary,side??(original?"B":1),original||side?mainInk:"#874328");}
    }
    if(state.pin&&state.kind!=="history"){const [x,y]=v.proj([state.pin.lon,state.pin.lat]);ctx.strokeStyle="#1e4354";ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,6.2,0,Math.PI*2);ctx.moveTo(x-10,y);ctx.lineTo(x-4,y);ctx.moveTo(x+4,y);ctx.lineTo(x+10,y);ctx.moveTo(x,y-10);ctx.lineTo(x,y-4);ctx.moveTo(x,y+4);ctx.lineTo(x,y+10);ctx.stroke();}
  }
  function loop(t){
    const dt=last?Math.min(.06,(t-last)/1000):1/60;last=t;
    if(!document.hidden&&state?.moving&&!reduced.matches){
      render(dt);anim=requestAnimationFrame(loop);
    }else anim=0;
  }
  function wake(){if(!anim&&state?.moving&&!reduced.matches){last=0;anim=requestAnimationFrame(loop);}}
  const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(()=>{
    sizes();
    if(state&&anchored)frameTrack(anchored.points,false,anchored.origin);
    dirty=true;if(state)render();wake();
  }):null;ro?.observe(canvas);
  const pos=(e)=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};const pointers=new Map();let pan=null,hadMulti=false;
  canvas.addEventListener("pointerdown",e=>{const p=pos(e);pointers.set(e.pointerId,p);canvas.setPointerCapture?.(e.pointerId);
    if(pointers.size===1){hadMulti=false;pan={p,start:{...camera},moved:false};}else if(pointers.size===2){const [a,b]=[...pointers.values()];pan={start:{...camera},gap:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])),moved:true};hadMulti=true;}});
  canvas.addEventListener("pointermove",e=>{if(!pointers.has(e.pointerId)||!pan)return;const p=pos(e);pointers.set(e.pointerId,p);
    if(pointers.size===2&&pan.gap){const [a,b]=[...pointers.values()];anchored=null;center(pan.start.lon,pan.start.lat,pan.start.scale*pan.gap/Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])));gesture?.();render();return;}
    if(pointers.size===1&&pan.p&&!hadMulti){const dx=p[0]-pan.p[0],dy=p[1]-pan.p[1];if(!pan.moved&&Math.hypot(dx,dy)<8)return;pan.moved=true;const v=view();anchored=null;center(pan.start.lon-dx/v.dx,pan.start.lat+dy/v.dy,pan.start.scale);gesture?.();render();}});
  canvas.addEventListener("pointerup",e=>{if(!pointers.has(e.pointerId))return;const p=pos(e);if(pointers.size===1&&pan&&!pan.moved&&!hadMulti)pointAction(view().inv(...p));pointers.delete(e.pointerId);if(!pointers.size)pan=null;});
  canvas.addEventListener("pointercancel",e=>{pointers.delete(e.pointerId);pan=null;});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)wake();});
  function sleep(){
    if(!state)return;
    cancelAnimationFrame(anim);
    anim=0;state=null;anchored=null;dots=[];visuals.clear();
  }
  return {set(next){
    if(!state||next.kind!==state.kind||next.revision!==state.revision||next.comparisonSide!==state.comparisonSide||next.h<state.h||next.h-state.h>2){
      dots=[];visuals.clear();
    }else if(next.windField!==state.windField)dots=[];
    state=next;
    if(!state.moving||reduced.matches)render();
    else wake();
  },center,fit(points,hud,origin,padding){sizes();anchored=origin?{points,origin}:null;frameTrack(points,hud,origin,padding);},
  zoom(f){anchored=null;center(camera.lon,camera.lat,camera.scale*f);gesture?.();render();},
  setCamera(next){anchored=null;center(next.lon,next.lat,next.scale);render();},
  goTo(p){center(p.lon,p.lat,camera.scale);},readCamera(){return {...camera};},draw(){render();},sleep,destroy(){ro?.disconnect();sleep();}};
}

