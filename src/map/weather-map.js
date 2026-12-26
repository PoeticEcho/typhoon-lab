import { AtlasCamera, clamp, DEG, lonDelta } from "./map-geometry.js";
import { makeWindField } from "./map-field.js";
import {
  buildFieldImage, cloudBands, drawEffects, drawGraticule, drawKey,
  drawPlaceNames, drawTerrain, observedTrack, selection, stormMarker, stormTrack,
} from "./map-ink.js";
import { drawIsobars } from "./isobars.js";
import { WindInk, windArrows, pointWind } from "./wind-ink.js";

function fitTrack(camera, points) {
  const valid = points.filter(p => Number.isFinite(p?.lon) && Number.isFinite(p.lat));
  if (!valid.length) return;
  let west = valid[0].lon, east = west, lon = west;
  let south = valid[0].lat, north = south;
  for (const p of valid) {
    lon += lonDelta(p.lon, lon);
    west = Math.min(west, lon); east = Math.max(east, lon);
    south = Math.min(south, p.lat); north = Math.max(north, p.lat);
  }
  const lat = (north + south) / 2;
  const aspect = camera.width / Math.max(1, camera.height);
  const span = Math.max(8, (east-west+3)*1.15,
    (north-south+3)*1.15*aspect / Math.max(.23, Math.cos(lat*DEG)));
  camera.center((east + west)/2, lat, span);
}

export function createWeatherMap(canvas, {onPoint, onNavigate, reduced = () => false} = {}) {
  const ctx = canvas.getContext("2d");
  const background = document.createElement("canvas");
  const terrain = document.createElement("canvas");
  const land = terrain.getContext("2d");
  let terrainDirty = true;
  const fieldImage = document.createElement("canvas");
  const bg = background.getContext("2d");
  const camera = new AtlasCamera();
  const particles = new WindInk();
  const pointers = new Map();
  const events = new AbortController();
  const signal = events.signal;
  const empty = [];
  let scene = {storms:empty, effects:empty, observed:empty, layer:"wind", wind:true, moving:false};
  let field = makeWindField(null,empty);
  let dirty = true, alive = true, ratio = 1, raf = 0, last = 0;
  let pressed = null, dragged = false;

  function queue() {
    if (alive && !raf && !document.hidden) raf = requestAnimationFrame(render);
  }
  function invalidate() {
    terrainDirty = dirty = true;
    particles.reset();
    queue();
  }
  function size() {
    const box = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(box.width)), height = Math.max(1, Math.round(box.height));
    const density = clamp(window.devicePixelRatio || 1,1,Math.min(2,Math.sqrt(2300000/(width*height))));
    if (camera.width === width && camera.height === height && ratio === density) return;
    ratio = density; camera.resize(width, height);
    canvas.width = background.width = Math.round(width*ratio);
    canvas.height = background.height = Math.round(height*ratio);
    terrainDirty = dirty = true; particles.reset();
  }
  function render(time) {
    raf = 0;
    if (!alive || !ctx || !bg || document.hidden) return;
    // The wind trails are decorative. Input and fresh model frames always
    // bypass this budget, including on 90 and 120 Hz screens.
    if(!dirty && last && time-last<32){queue();return;}
    const {width, height} = camera;
    const animating = scene.moving && scene.wind && Boolean(scene.grid) && !reduced();
    if (dirty) {
      bg.setTransform(ratio,0,0,ratio,0,0);
      if(land) {
        if(terrainDirty) {
          if(terrain.width!==canvas.width)terrain.width=canvas.width;
          if(terrain.height!==canvas.height)terrain.height=canvas.height;
          land.setTransform(ratio,0,0,ratio,0,0);
          drawTerrain(land,camera);
          terrainDirty=false;
        }
        bg.drawImage(terrain,0,0,width,height);
      } else drawTerrain(bg,camera);
      if (buildFieldImage(fieldImage,camera,scene.grid,scene.layer,field)) {
        bg.drawImage(fieldImage,0,0,width,height);
      }
      drawGraticule(bg,camera);
      if (scene.contours) drawIsobars(bg,camera,scene.grid);
      drawPlaceNames(bg,camera);
      drawEffects(bg,camera,scene.effects);
      observedTrack(bg,camera,scene.observed);
      for (const storm of scene.storms) stormTrack(bg,camera,storm);
      if (scene.wind && scene.grid) windArrows(bg,camera,field,animating,scene.storms);
      for (const storm of scene.storms) cloudBands(bg,camera,storm);
      dirty = false;
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.drawImage(background,0,0,width,height);

    if (animating) particles.paint(ctx,camera,field,scene.storms,last ? clamp((time-last)/1000,0,.065) : 0);
    last = animating ? time : 0;
    for (const storm of scene.storms) {
      stormMarker(ctx,camera,storm);
    }
    if (scene.observedFix) {
      const p = scene.observedFix;
      const [x,y] = camera.xy(p.lon,p.lat);
      ctx.beginPath();ctx.arc(x,y,6.5,0,Math.PI*2);
      ctx.fillStyle="#854581";ctx.fill();ctx.strokeStyle="white";ctx.lineWidth=2;ctx.stroke();
    }
    selection(ctx,camera,scene.point);
    if(scene.grid&&scene.wind)pointWind(ctx,camera,field,scene.point);
    drawKey(ctx,camera,scene.layer,Boolean(scene.grid));
    if (animating) queue();
  }

  function place(e) {
    const box = canvas.getBoundingClientRect();
    return {x:e.clientX-box.left, y:e.clientY-box.top};
  }
  function measurePair(points) {
    const [a,b] = points;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,dist:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  function navigate() { invalidate(); onNavigate?.(); }
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    const p = place(e);
    pointers.set(e.pointerId,p);
    if (pointers.size === 1) { pressed = p; dragged = false; } else dragged = true;
    canvas.setPointerCapture?.(e.pointerId);
  }, {signal});
  canvas.addEventListener("pointermove", e => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const p = place(e);
    if (pointers.size === 2) {
      const before = measurePair(pointers.values());
      pointers.set(e.pointerId,p);
      const after = measurePair(pointers.values());
      camera.zoomAt(after.dist/before.dist,before.x,before.y);
      camera.moveBy(after.x-before.x,after.y-before.y);
    } else {
      if (!dragged && Math.hypot(p.x-pressed.x,p.y-pressed.y)<7) return;
      pointers.set(e.pointerId,p); dragged = true;
      camera.moveBy(p.x-old.x,p.y-old.y);
    }
    navigate();
  }, {signal});
  function release(e,cancelled) {
    if (!pointers.has(e.pointerId)) return;
    const p = place(e), tapped = !cancelled && pointers.size === 1 && !dragged;
    pointers.delete(e.pointerId);
    if (!pointers.size) pressed = null;
    if (tapped) {
      const [lon,lat] = camera.geo(p.x,p.y);
      if (Math.abs(lat)<=90) onPoint?.(lon,lat);
    }
  }
  canvas.addEventListener("pointerup",e=>release(e,false),{signal});
  canvas.addEventListener("pointercancel",e=>release(e,true),{signal});
  canvas.addEventListener("lostpointercapture",e=>release(e,true),{signal});
  canvas.addEventListener("wheel",e=>{
    e.preventDefault();
    const p=place(e);
    camera.zoomAt(Math.exp(clamp(-e.deltaY*.002,-.7,.7)),p.x,p.y);
    navigate();
  },{signal,passive:false});
  canvas.addEventListener("keydown",e=>{
    const moves = {ArrowRight:[-50,0],ArrowLeft:[50,0],ArrowUp:[0,50],ArrowDown:[0,-50]};
    if (moves[e.key]) camera.moveBy(...moves[e.key]);
    else if (e.key==="+" || e.key==="=") camera.zoomAt(1.4);
    else if (e.key==="-") camera.zoomAt(1/1.4);
    else if (e.key==="Enter" || e.key===" ") {e.preventDefault();onPoint?.(camera.lon,camera.lat);return;}
    else return;
    e.preventDefault(); navigate();
  },{signal});
  function resize(){size();queue();}
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  window.addEventListener("resize",resize,{signal});
  document.addEventListener("visibilitychange",()=>{last=0;queue();},{signal});
  const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  motion?.addEventListener?.("change",invalidate,{signal});
  size(); queue();
  return {
    windAt(lon,lat){return field(lon,lat);},
    set(next) {
      const updated = {...scene,...next};
      updated.storms ??= empty;
      if (updated.grid !== scene.grid || updated.storms !== scene.storms) field = makeWindField(updated.grid,updated.storms);
      for (const key of ["grid","storms","effects","observed","layer","wind","moving","contours"]) {
        if (updated[key] !== scene[key]) dirty = true;
      }
      if(updated.point!==scene.point)last=0;
      scene=updated;queue();
    },
    center(lon,lat,span){camera.center(lon,lat,span);invalidate();},
    zoom(factor){camera.zoomAt(factor);navigate();},
    fit(points){size();fitTrack(camera,points || empty);invalidate();},
    destroy(){alive=false;events.abort();observer?.disconnect();cancelAnimationFrame(raf);particles.reset();pointers.clear();terrain.width=background.width=fieldImage.width=0;},
  };
}
