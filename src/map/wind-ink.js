import { clamp, DEG } from "./map-geometry.js";

// Vectors are true east/north winds in m/s. The unequal map scales and
// local parallel length are accounted for before drawing a direction.
function vector(camera, field, x, y) {
  const [lon, lat] = camera.geo(x, y);
  if (Math.abs(lat) > 87) return [0, 0, 0];
  const [u, v] = field(lon, lat), speed = Math.hypot(u, v);
  const vx = u * camera.xScale / (camera.yScale * Math.max(.06, Math.cos(lat * DEG))), vy = -v;
  const norm = Math.hypot(vx, vy);
  return norm > .06 ? [vx / norm, vy / norm, speed] : [0, 0, 0];
}

function appendArrow(ctx, x, y, dx, dy, size) {
  const tx = x + dx * size * .55, ty = y + dy * size * .55;
  const head = clamp(size * .34, 2.5, 5.8);
  ctx.moveTo(x - dx * size * .45, y - dy * size * .45); ctx.lineTo(tx, ty);
  ctx.moveTo(tx - dx * head - dy * head * .55, ty - dy * head + dx * head * .55);
  ctx.lineTo(tx, ty); ctx.lineTo(tx - dx * head + dy * head * .55, ty - dy * head - dx * head * .55);
}

// Backtrace several short segments through the local field. The head marks
// the sampled direction even when a tight eyewall turns beneath the tail.
export function windArrows(ctx, camera, field, moving, storms) {
  const space=clamp(Math.min(camera.width,camera.height)/(moving?7:9),26,moving?54:39);
  const strokePath=(x,y,limit)=>{
    const [dx,dy,speed]=vector(camera,field,x,y);
    if(speed<.45)return;
    const length=clamp(5+3.4*Math.sqrt(speed),6,limit);
    let tx=x,ty=y;
    ctx.moveTo(x,y);
    for(let i=0;i<4;i++){
      const [ux,uy,mag]=vector(camera,field,tx,ty);
      if(mag<.45)break;
      tx-=ux*length/4;ty-=uy*length/4;ctx.lineTo(tx,ty);
    }
    const head=clamp(length*.22,2.4,5);
    ctx.moveTo(x-dx*head-dy*head*.55,y-dy*head+dx*head*.55);
    ctx.lineTo(x,y);ctx.lineTo(x-dx*head+dy*head*.55,y-dy*head-dx*head*.55);
  };
  ctx.save();ctx.beginPath();
  for(let row=0,y=space*.58;y<camera.height-3;row++,y+=space){
    for(let x=space*(row%2?.80:.30);x<camera.width-3;x+=space){
      strokePath(x,y,space*.68);
    }
  }
  for(const s of storms){
    if(s.ended||s.observedOnly||s.wind<9)continue;
    const [cx,cy]=camera.xy(s.lon,s.lat);
    const core=(s.radiusKm||65)/110.57*camera.yScale;
    for(const factor of [1,2.6]){
      const r=core*factor;
      if(r<8||r>Math.max(camera.width,camera.height)||cx+r<0||cy+r<0||cx-r>camera.width||cy-r>camera.height)continue;
      const count=clamp(Math.floor(2*Math.PI*r/26),4,14);
      for(let i=0;i<count;i++){
        const angle=2*Math.PI*(i+.35)/count;
        strokePath(cx+r*Math.cos(angle),cy+r*Math.sin(angle),Math.min(space*.68,r*.68));
      }
    }
  }
  ctx.lineCap="round";ctx.lineJoin="round";
  ctx.strokeStyle=moving?"rgba(249,255,244,.44)":"rgba(249,255,244,.88)";ctx.lineWidth=moving?2.6:3;ctx.stroke();
  ctx.strokeStyle=moving?"rgba(28,82,105,.37)":"rgba(28,82,105,.80)";ctx.lineWidth=moving?1:1.4;ctx.stroke();ctx.restore();
}

export function pointWind(ctx,camera,field,point){
  if(!point)return;
  const [x,y]=camera.xy(point.lon,point.lat);
  const [dx,dy,speed]=vector(camera,field,x,y);
  if(speed<.45)return;
  const size=clamp(12+speed*.45,13,31);
  ctx.save();ctx.beginPath();appendArrow(ctx,x+dx*(13+size*.45),y+dy*(13+size*.45),dx,dy,size);
  ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#fffdf0";ctx.lineWidth=4;ctx.stroke();
  ctx.strokeStyle="#104f66";ctx.lineWidth=2;ctx.stroke();ctx.restore();
}

const TRAIL=20, STORM_PARCELS=34;
const motionRate=speed=>speed>.10?Math.min(140,speed*2.55):0;

// A small ring buffer per moving parcel avoids allocating a polyline per
// paint. Adaptive midpoint advection resolves sharply turning eye-wall winds.
export class WindInk {
  constructor() { this.parcels=[];this.randomState=21421;this.w=0;this.h=0;this.storms=[]; }
  random() { this.randomState=(Math.imul(this.randomState,1664525)+1013904223)>>>0; return this.randomState/4294967296; }
  seed(p, camera, gridIndex, randomPosition) {
    const {width:w,height:h}=camera;
    const s=p.storm;
    if (s) {
      const [cx,cy]=camera.xy(s.lon,s.lat);
      const radius=clamp(((s.galeRadiusKm||s.radiusKm||70)+120)/110.57*camera.yScale,10,Math.min(w,h)*.55);
      const angle=this.random()*2*Math.PI, core=(s.radiusKm||65)/110.57*camera.yScale;
      const r=p.coreSeed?Math.min(radius,core*(.65+this.random()*1.5)):radius*Math.sqrt(this.random());
      p.x=cx+Math.cos(angle)*r;p.y=cy+Math.sin(angle)*r;
    } else if (!randomPosition) {
      p.x=((gridIndex%this.cols)+this.random())/this.cols*w;
      p.y=(Math.floor(gridIndex/this.cols)+this.random())/this.rows*h;
    } else {p.x=this.random()*w;p.y=this.random()*h;}
    p.speed=0;p.age=0;p.life=1.35+this.random()*2.1;p.head=0;p.count=1;
    p.xs[0]=p.x;p.ys[0]=p.y;
  }
  reset() { this.parcels=[];this.w=0;this.h=0; }
  prepare(camera,storms) {
    const {width:w,height:h}=camera;
    const local=storms.filter(s=>!s.ended&&!s.observedOnly&&s.wind>=9).filter(s=>{
      const [x,y]=camera.xy(s.lon,s.lat);return x>=-25&&x<w+25&&y>=-25&&y<h+25;
    }).slice(-4);
    const ids=local.map(s=>s.id);
    if(w===this.w&&h===this.h&&this.storms.length===ids.length&&this.storms.every((v,i)=>v===ids[i])){
      for(const p of this.parcels)if(p.stormIndex>=0)p.storm=local[p.stormIndex];
      return;
    }
    this.storms=ids;this.w=w;this.h=h;
    const nominal=clamp(w*h/660,94,640);
    this.cols=Math.max(2,Math.round(Math.sqrt(nominal*w/Math.max(1,h))));
    this.rows=Math.max(2,Math.ceil(nominal/this.cols));
    const uniform=this.cols*this.rows;
    this.parcels=Array.from({length:uniform+local.length*STORM_PARCELS},(_,i)=>{
      const stormIndex=i<uniform?-1:Math.floor((i-uniform)/STORM_PARCELS);
      const p={coreSeed:i%2===0,xs:new Float32Array(TRAIL),ys:new Float32Array(TRAIL),stormIndex,storm:local[stormIndex]};
      this.seed(p,camera,i,false);
      // Stagger aged parcels across the flow rather than replacing a whole
      // screen at once two seconds after opening.
      p.life*=.30+.70*this.random();return p;
    });
  }
  paint(ctx,camera,field,storms,dt) {
    this.prepare(camera,storms);
    ctx.beginPath();
    for(const p of this.parcels) {
      if(p.age>=p.life||p.x< -5||p.y< -5||p.x>camera.width+5||p.y>camera.height+5)this.seed(p,camera,0,true);
      p.age+=dt;
      const [dx,dy,speed]=vector(camera,field,p.x,p.y), step=motionRate(speed)*dt;
      p.speed=speed;
      if (step>0.001) {
        const [mx,my,midSpeed]=vector(camera,field,p.x+dx*step*.5,p.y+dy*step*.5),travel=motionRate(midSpeed)*dt;
        p.x+=mx*travel;p.y+=my*travel;
        p.head=(p.head+1)%TRAIL;p.count=Math.min(TRAIL,p.count+1);p.xs[p.head]=p.x;p.ys[p.head]=p.y;
      }
      if (p.count<2) continue;
      let j=(p.head-p.count+1+TRAIL)%TRAIL;
      ctx.moveTo(p.xs[j],p.ys[j]);
      for(let n=1;n<p.count;n++){j=(j+1)%TRAIL;ctx.lineTo(p.xs[j],p.ys[j]);}
    }
    ctx.lineCap="round";ctx.lineJoin="round";
    ctx.strokeStyle="rgba(235,255,238,.68)";ctx.lineWidth=2.9;ctx.stroke();
    ctx.strokeStyle="rgba(24,94,111,.72)";ctx.lineWidth=1.25;ctx.stroke();
    // Short head strokes are drawn by speed class in three canvas batches.
    // Strong, rapidly advancing wind reads differently from calm air.
    const inks=["#e9fff4","#e4fffc","#ffe9a8"];
    for(let band=0;band<inks.length;band++){
      ctx.beginPath();
      for(const p of this.parcels){
        if(p.count<3||(p.speed<8?0:p.speed<17?1:2)!==band)continue;
        const j=(p.head+TRAIL-Math.min(3,p.count-1))%TRAIL;
        ctx.moveTo(p.xs[j],p.ys[j]);ctx.lineTo(p.x,p.y);
      }
      ctx.strokeStyle=inks[band];ctx.lineWidth=1.3+band*.35;ctx.stroke();
    }
  }
}
