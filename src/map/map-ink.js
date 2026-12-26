import { clamp, DEG, drawCoastPath, lonDelta } from "./map-geometry.js";
import { locator, valueAt, scaleFor, shade, trackColor } from "./map-field.js";

const RAD = Math.PI * 2;
const uiFont = 'system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const places = [
  [127.9,35.8,"한반도","land"],[138.4,37.5,"일본","land"],[117,33.5,"중국","land"],[121.1,23.6,"대만","place"],
  [122.2,13.6,"필리핀","land"],[107.7,15.5,"베트남","land"],[137.4,-24.8,"호주","land"],
  [154,23,"북서태평양","sea"],[134,16.5,"필리핀해","sea"],[115,14.5,"남중국해","sea"],
  [130,30,"동중국해","sea"],[132.3,39.2,"동해","sea"],[90.1,14.5,"벵골만","sea"],
  [151,-12.3,"산호해","sea"],[79,-25,"인도양","sea"],[-52,24,"북대서양","sea"],
  [-85.7,23,"멕시코만","sea"],[-134,8,"동태평양","sea"],[169,-25,"남태평양","sea"],
  [21,-8,"아프리카","land"],[-59,-15,"남아메리카","land"],[-95,40,"북아메리카","land"],
  [80,45,"아시아","land"],[70,16.8,"아라비아해","sea"],
  [126.53,33.4,"제주","city"],[129.07,35.15,"부산","city"],[127,37.56,"서울","city"],
  [127.68,26.21,"오키나와","city"],[121,14.6,"마닐라","city"],[130.55,31.6,"가고시마","city"],
  [144.75,13.47,"괌","city"]
];
const tools = {
  warm:["#cc7644","온"],cool:["#357caa","냉"],moisture:["#338c8c","습"],dry:["#98794f","건"],
  low:["#af586a","저"],high:["#497aaa","고"],"warm-air":["#ca7857","온"],"cold-air":["#4d94ae","냉"],
  updraft:["#378b7c","↑"],downdraft:["#7a6e9f","↓"],"low-shear":["#448f81","약"],"high-shear":["#956a9c","강"],
  "unstable-air":["#c56e55","불"],"stable-air":["#588560","안"],typhoon:["#c06652","태"]
};
function label(ctx,text,x,y,color,size=12,align="center",weight=650,halo="#f2f8e8") {
  ctx.font=weight+" "+size+"px "+uiFont;ctx.textAlign=align;ctx.textBaseline="middle";
  ctx.lineWidth=2.6;ctx.lineJoin="round";ctx.strokeStyle=halo;ctx.strokeText(text,x,y);
  ctx.fillStyle=color;ctx.fillText(text,x,y);
}
function polyline(ctx,points) {
  ctx.beginPath();
  points.forEach(([x,y],i)=>{if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
}
function circle(ctx,x,y,r,fill,stroke,width=1) {
  if (r<=0) return;
  ctx.beginPath();ctx.arc(x,y,r,0,RAD);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function overlap(rect,list) {
  return list.some(b=>rect[0]<b[2] && rect[2]>b[0] && rect[1]<b[3] && rect[3]>b[1]);
}

export function drawTerrain(ctx,camera) {
  const {width:w,height:h}=camera;
  const ocean=ctx.createLinearGradient(0,0,w*.4,h);
  ocean.addColorStop(0,"#b8e4dc");ocean.addColorStop(.55,"#96d8d7");ocean.addColorStop(1,"#8ccbd2");
  ctx.fillStyle=ocean;ctx.fillRect(0,0,w,h);
  drawCoastPath(ctx,camera);
  ctx.lineJoin="round";ctx.strokeStyle="rgba(230,249,229,.60)";ctx.lineWidth=6;ctx.stroke();
  ctx.strokeStyle="#84b6ac";ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle="#dce6bd";ctx.fill("evenodd");
  ctx.strokeStyle="#8fac91";ctx.lineWidth=.8;ctx.stroke();
}

// Only geometry is stable between model updates. Values and land masks are
// read from the current grid even if two simulations have identical extents.
const projections = new WeakMap();
export function buildFieldImage(canvas,camera,grid,layer,windAt) {
  if(!grid) return false;
  const w=clamp(Math.round(camera.width/5),20,160),h=clamp(Math.round(camera.height/5),16,110);
  const key=[camera.width,camera.height,camera.lon,camera.lat,camera.span,grid.cols,grid.rows,grid.step,grid.west,grid.south].join("/");
  let projection=projections.get(canvas);
  if(!projection || key!==projection.key) {
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const ctx=canvas.getContext("2d");
    if(!ctx)return false;
    const cells=[];
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const [lon,lat]=camera.geo((x+.5)/w*camera.width,(y+.5)/h*camera.height);
      if(Math.abs(lat)<=90)cells.push({lon,lat,at:locator(grid,lon,lat),i:(y*w+x)*4});
    }
    projection={key,ctx,cells,image:ctx.createImageData(w,h)};
    projections.set(canvas,projection);
  }
  const {ctx,cells,image}=projection, data=image.data;
  data.fill(0);
  for(const {lon,lat,at,i} of cells) {
    const value=layer==="wind" ? Math.hypot(...windAt(lon,lat,at)) : valueAt(grid[layer],at);
    if(value===null)continue;
    // The temperature field is sea surface temperature and has no land colour.
    const land=valueAt(grid.land,at);
    if(layer==="temp" && land!==null && land>.5)continue;
    const c=shade(layer,value);
    data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=layer==="wind"?(land>.5?50:112):(land>.5?125:192);
  }
  ctx.putImageData(image,0,0);return true;
}

export function drawGraticule(ctx,camera) {
  const {width:w,height:h}=camera;const [left,south,right,north]=camera.bounds;
  const interval=[1,2,5,10,15,30,60,90].find(n=>n*camera.xScale>=Math.max(68,Math.min(130,w/4))) || 90;
  ctx.lineWidth=.8;ctx.strokeStyle="rgba(54,108,109,.24)";ctx.setLineDash([2,4]);
  ctx.beginPath();
  for(let lon=Math.ceil(left/interval)*interval;lon<=right;lon+=interval) {
    const x=camera.xyRaw(lon,camera.lat)[0];ctx.moveTo(x,0);ctx.lineTo(x,h);
  }
  for(let lat=Math.ceil(Math.max(south,-90)/interval)*interval;lat<=Math.min(north,90);lat+=interval) {
    const y=camera.xyRaw(camera.lon,lat)[1];ctx.moveTo(0,y);ctx.lineTo(w,y);
  }
  ctx.stroke();ctx.setLineDash([]);
  if(south<0 && north>0) {
    const y=camera.xyRaw(camera.lon,0)[1];
    ctx.setLineDash([6,4]);ctx.strokeStyle="rgba(76,114,103,.58)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();ctx.setLineDash([]);
    if(y>16&&y<h-22)label(ctx,"적도",9,y-8,"#486d64",10,"left");
  }
  if(w>265 && h>115) {
    const topLat=Math.round(camera.geo(0,15)[1]/interval)*interval;
    for(let lon=Math.ceil(left/interval)*interval;lon<=right;lon+=interval) {
      const x=camera.xyRaw(lon,topLat)[0];
      if(x<30 || x>w-45)continue;
      const de=((Math.round(lon)+540)%360)-180;
      label(ctx,Math.abs(de)+"°"+(de>0?"E":de<0?"W":""),x,9,"#34666c",9,"center",550,"#c1e1d5");
    }
  }
}

export function drawPlaceNames(ctx,camera,avoid=[]) {
  const {width:w,height:h}=camera;
  const used=avoid.map(a=>a.slice());
  for(const [lon,lat,name,kind] of places) {
    if((kind==="city" && camera.span>28)||(kind==="place" && camera.span>95)||(kind==="sea" && camera.span>180 && name.length>4))continue;
    const [x,y]=camera.xy(lon,lat),fs=kind==="city"?10:kind==="sea"?(w>390?13:12):12;
    const delta=kind==="city"?9:0,half=name.length*fs/2+3;
    if(x-half<3 || x+half>w-3 || y<24 || y>h-25)continue;
    const box=[x-half,y-delta-9,x+half,y-delta+9];if(overlap(box,used))continue;
    if(kind==="city")circle(ctx,x,y,2,"#437063","#ededd4",.8);
    label(ctx,name,x,y-delta,kind==="sea"?"#36757b":"#526f55",fs,"center",kind==="city"?570:700,
      kind==="sea"?"rgba(184,227,218,.8)":"rgba(233,240,210,.92)");
    used.push(box);
  }
}

export function drawEffects(ctx,camera,effects) {
  for(const e of effects||[]) {
    if(!Number.isFinite(e.lon+e.lat))continue;
    const [x,y]=camera.xy(e.lon,e.lat);
    const size=Math.max(4,Math.min(camera.width*1.4,(e.radiusKm||120)/110.57*camera.yScale));
    if(x+size<0||x-size>camera.width||y+size<0||y-size>camera.height)continue;
    const [color,text]=tools[e.type] || ["#6a8274","·"];
    ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.globalAlpha=.10;
    ctx.beginPath();ctx.ellipse(x,y,size*camera.xScale/(camera.yScale*Math.max(.25,Math.cos(e.lat*DEG))),size,0,0,RAD);ctx.fill();
    ctx.globalAlpha=.68;ctx.setLineDash([3,4]);ctx.lineWidth=1;ctx.stroke();ctx.restore();
    if(size>10) {
      ctx.fillStyle="#fff6de";ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();
      ctx.rect(x-8,y-8,16,16);ctx.fill();ctx.stroke();label(ctx,text,x,y+.3,color,10);
    }
  }
}

export function cloudBands(ctx,camera,storm) {
  if(storm.ended || !(storm.wind>=7))return;
  const [x,y]=camera.xy(storm.lon,storm.lat);
  const km=storm.galeRadiusKm>20?storm.galeRadiusKm:Math.max(85,storm.wind*5);
  const radius=km/110.57*camera.yScale;
  if(radius<8||x+radius*1.5<0||x-radius*1.5>camera.width||y+radius*1.5<0||y-radius*1.5>camera.height)return;
  const sign=storm.lat<0?-1:1, count=storm.wind>=25?4:3;
  ctx.save();ctx.translate(x,y);ctx.scale(camera.xScale/(camera.yScale*Math.max(.22,Math.cos(storm.lat*DEG))),1);
  for(let b=0;b<count;b++) {
    const lines=[];
    for(let i=0;i<=22;i++) {
      const q=i/22, theta=RAD*b/count+q*(storm.wind>=17?2.65:1.4)+(storm.id?.toString().length||1)*.27;
      const r=radius*(1.28-1.12*q);
      lines.push([Math.cos(theta)*r,-sign*Math.sin(theta)*r]);
    }
    polyline(ctx,lines);ctx.lineWidth=clamp(radius*.22,2,23);ctx.lineCap="round";ctx.strokeStyle="rgba(252,252,231,.45)";ctx.stroke();
    for(let i=3;i<22;i+=3)circle(ctx,lines[i][0],lines[i][1],clamp(radius*(.055+i*.0028),1,13),"rgba(254,254,240,.56)");
  }
  if(storm.wind>=39 && radius>22)circle(ctx,0,0,clamp(radius*.095,2,8),"#aacfd0","rgba(255,254,231,.9)",1.4);
  ctx.restore();
}

function traceSegments(camera,points) {
  const segments=[];
  let prev=null;
  for(const p of points||[]) {
    if(!p || !Number.isFinite(p.lon+p.lat)) {prev=null;continue;}
    if(prev) {
      const x0=camera.lon+lonDelta(prev.lon,camera.lon), x1=x0+lonDelta(p.lon,prev.lon);
      const a=camera.xyRaw(x0,prev.lat),b=camera.xyRaw(x1,p.lat);
      const copies=[0];
      if(x0<camera.bounds[0] || x1<camera.bounds[0])copies.push(360*camera.xScale);
      if(x0>camera.bounds[2] || x1>camera.bounds[2])copies.push(-360*camera.xScale);
      for(const off of copies) {
        const ax=a[0]+off,bx=b[0]+off;
        if(Math.min(ax,bx)>camera.width+4||Math.max(ax,bx)<-4||Math.min(a[1],b[1])>camera.height+4||Math.max(a[1],b[1])< -4)continue;
        segments.push([ax,a[1],bx,b[1],p.wind ?? p.windMs ?? prev.wind]);
      }
    }
    prev=p;
  }
  return segments;
}

export function observedTrack(ctx,camera,points) {
  if(!points?.length)return;
  const segments=traceSegments(camera,points);
  // Continue dash phase across samples: connecting nearby recorded fixes in
  // individual strokes would otherwise make the dashed path look solid.
  ctx.beginPath();let lastX,lastY;
  for(const [x,y,nx,ny] of segments){
    if(Math.abs(x-lastX)>.5 || Math.abs(y-lastY)>.5 || lastX==null)ctx.moveTo(x,y);
    ctx.lineTo(nx,ny);lastX=nx;lastY=ny;
  }
  ctx.strokeStyle="rgba(255,255,248,.9)";ctx.lineWidth=4;ctx.setLineDash([]);ctx.stroke();
  ctx.strokeStyle="#853a83";ctx.lineWidth=2.1;ctx.setLineDash([5,4]);ctx.stroke();ctx.setLineDash([]);
  const jump=Math.max(1,Math.floor(points.length/20));
  for(let i=0;i<points.length;i+=jump){const p=points[i];if(!Number.isFinite(p?.lon+p?.lat))continue;const [px,py]=camera.xy(p.lon,p.lat);circle(ctx,px,py,2,"#fbf3ef","#853a83",1);}
}

function diamond(ctx,x,y,size,color) {
  polyline(ctx,[[x,y-size],[x+size,y],[x,y+size],[x-size,y],[x,y-size]]);
  ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle="#fff8e8";ctx.stroke();
}
export function stormTrack(ctx,camera,storm) {
  const points=storm.track||[];
  if(!points.length)return;
  const segments=traceSegments(camera,points);
  ctx.lineCap="round";ctx.lineWidth=4.8;ctx.strokeStyle="rgba(255,249,225,.93)";ctx.beginPath();
  for(const [x,y,nx,ny] of segments){ctx.moveTo(x,y);ctx.lineTo(nx,ny);}ctx.stroke();
  // Group by intensity to keep long historical journeys inexpensive to redraw.
  const groups=new Map();
  for(const s of segments){const color=trackColor(s[4]);if(!groups.has(color))groups.set(color,[]);groups.get(color).push(s);}
  ctx.lineWidth=2.7;
  for(const [color,lines] of groups){ctx.beginPath();for(const [x,y,nx,ny] of lines){ctx.moveTo(x,y);ctx.lineTo(nx,ny);}ctx.strokeStyle=color;ctx.stroke();}
  const first=points[0];
  if(Number.isFinite(first?.lon+first?.lat)){const [x,y]=camera.xy(first.lon,first.lat);circle(ctx,x,y,3.3,"#fff5d6","#397e86",1.6);}
  let peak=points[0];
  for(const p of points)if(Number.isFinite(p?.wind) && p.wind>(peak?.wind??-1))peak=p;
  if(peak?.wind>=17 && peak!==first && (storm.ended || peak.wind>(storm.wind??0)+2)){
    const [x,y]=camera.xy(peak.lon,peak.lat);
    diamond(ctx,x,y,4.3,"#9a3d70");
  }
}

export function stormMarker(ctx,camera,storm) {
  if(!Number.isFinite(storm.lon+storm.lat))return null;
  const [x,y]=camera.xy(storm.lon,storm.lat);
  if(x< -20||y< -20||x>camera.width+20||y>camera.height+20)return null;
  const wind=storm.wind??0,color=storm.ended?"#657c7f":trackColor(wind);
  ctx.save();ctx.translate(x,y);
  if(storm.ended) {
    circle(ctx,0,0,6,"#f7f4df",color,1.4);
    polyline(ctx,[[-3,-3],[3,3]]);ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.stroke();polyline(ctx,[[-3,3],[3,-3]]);ctx.stroke();
  } else {
    circle(ctx,0,0,wind>=17?8:6.4,"#fffae9",color,2);
    if(wind>=17) {
      ctx.scale(1,storm.lat<0?-1:1);
      for(let b=0;b<2;b++){ctx.beginPath();ctx.arc((b?-1:1)*1.2,0,3.0,b*Math.PI-.55,b*Math.PI+2.7,true);ctx.lineWidth=2.5;ctx.strokeStyle=color;ctx.stroke();}
      circle(ctx,0,0,1.25,color);
    } else {circle(ctx,0,0,2.0,color);}
  }
  ctx.restore();
  const name=storm.name || (storm.ended?"소멸":null);
  if(name){const ty=clamp(y-16,16,Math.max(16,camera.height-17));const half=Math.min(name.length,14)*5.8+4;
    const tx=clamp(x,half+3,Math.max(half+3,camera.width-half-3));
    label(ctx,name.slice(0,14),tx,ty,"#354f51",11,"center",740,"#fff7df");return [tx-half,ty-9,tx+half,ty+8];}
  return [x-8,y-8,x+8,y+8];
}

export function selection(ctx,camera,p) {
  if(!p || !Number.isFinite(p.lon+p.lat))return;
  const [x,y]=camera.xy(p.lon,p.lat);
  ctx.save();ctx.strokeStyle="#264f51";ctx.lineWidth=1.3;ctx.setLineDash([2,3]);ctx.beginPath();ctx.arc(x,y,11,0,RAD);ctx.stroke();ctx.restore();
  ctx.strokeStyle="#31595a";ctx.lineWidth=1.6;ctx.beginPath();
  for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){ctx.moveTo(x+dx*9,y+dy*9);ctx.lineTo(x+dx*14,y+dy*14);}
  ctx.stroke();
}

export function drawKey(ctx,camera,layer,hasGrid) {
  const {width:w,height:h}=camera;if(w<100||h<75)return;
  const compact=w<330 || h<165;
  if(!compact){
    label(ctx,"N",w-15,18,"#295358",10);
    ctx.fillStyle="#345f62";polyline(ctx,[[w-15,25],[w-18,34],[w-15,32],[w-12,34],[w-15,25]]);ctx.fill();
  }
  const unitPx=camera.yScale/110.57;
  let km=[5,10,25,50,100,250,500,1000,2500,5000].filter(n=>n*unitPx<=Math.min(65,w*.24)).at(-1);
  if(!km)km=5;
  const width=km*unitPx,x=9,y=h-8;
  ctx.strokeStyle="rgba(246,249,224,.9)";ctx.lineWidth=3.6;
  polyline(ctx,[[x,y-3],[x,y],[x+width,y],[x+width,y-3]]);ctx.stroke();ctx.strokeStyle="#426c68";ctx.lineWidth=1.1;ctx.stroke();
  label(ctx,km+" km",x+width*.5,y-9,"#375d5c",9);
  if(!hasGrid||w<218)return;
  const sc=scaleFor(layer),n=Math.min(95,w*.29),edge=w-9;
  const gradient=ctx.createLinearGradient(edge-n,0,edge,0);
  sc.stops.forEach((v,i)=>gradient.addColorStop(i/(sc.stops.length-1),"rgb("+v.join(",")+")"));
  ctx.fillStyle="rgba(255,253,237,.82)";ctx.fillRect(edge-n-5,h-32,n+10,29);
  ctx.fillStyle=gradient;ctx.fillRect(edge-n,h-17,n,5);
  label(ctx,sc.label+" "+sc.unit,edge-n/2,h-24,"#456360",9);
  label(ctx,String(sc.min),edge-n,h-7,"#456360",8,"left");label(ctx,String(sc.max),edge,h-7,"#456360",8,"right");
}

