import { clamp, DEG, lonDelta } from "./map-geometry.js";

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (value) => { const t = clamp(value, 0, 1); return t*t*(3-2*t); };

export function locator(grid, lon, lat) {
  if (!grid?.cols || !grid.rows || !grid.step || !Number.isFinite(lon + lat)) return null;
  const { cols, rows, west, south, step } = grid;
  const full = cols * step >= 359;
  let gx = (((lon - west) % 360) + 360) % 360 / step;
  if (!full && gx > cols - .5) {
    // The grid may start within half a cell of the candidate point.
    gx -= 360 / step;
  }
  const gy = (lat - south) / step;
  if ((!full && (gx < -.5 || gx > cols - .5)) || gy < -.5 || gy > rows - .5) return null;
  const cx = full ? gx : clamp(gx, 0, cols - 1);
  const cy = clamp(gy, 0, rows - 1), x0 = Math.floor(cx), y0 = Math.floor(cy);
  const x1 = full ? (x0 + 1) % cols : Math.min(x0 + 1, cols - 1), y1 = Math.min(y0 + 1, rows - 1);
  return { i0:y0*cols+x0,i1:y0*cols+x1,i2:y1*cols+x0,i3:y1*cols+x1,fx:cx-x0,fy:cy-y0 };
}

export function valueAt(array, l) {
  if (!array || !l) return null;
  const v0=array[l.i0],v1=array[l.i1],v2=array[l.i2],v3=array[l.i3];
  if (Number.isFinite(v0) && Number.isFinite(v1) && Number.isFinite(v2) && Number.isFinite(v3)) return mix(mix(v0,v1,l.fx),mix(v2,v3,l.fx),l.fy);
  // Ignore unavailable station/grid values instead of introducing zeros at their boundary.
  const vals=[v0,v1,v2,v3], ws=[(1-l.fx)*(1-l.fy),l.fx*(1-l.fy),(1-l.fx)*l.fy,l.fx*l.fy];
  let sum=0,weight=0;
  for(let i=0;i<4;i++) if(Number.isFinite(vals[i])){sum+=ws[i]*vals[i];weight+=ws[i];}
  return weight>0?sum/weight:null;
}

export function sampleGrid(grid, key, lon, lat) { return valueAt(grid?.[key], locator(grid, lon, lat)); }

// Inflow angle and radial profile adapted from stormVortexAt in TypoStudio's
// Typhoon Lab v0.8.0. Longitude wraps through the date line. Air spirals
// counterclockwise in the north and clockwise in the south.
function circulation(storm, lon, lat) {
  if (storm.ended || !(storm.wind > 0)) return [0,0];
  const dx=111.32*lonDelta(lon,storm.lon)*Math.max(.02, Math.cos((lat+storm.lat)*DEG/2));
  const dy=110.57*(lat-storm.lat);
  const age = clamp((storm.ageHours ?? 24)/96, 0, 1);
  const outer=500+1000*age;
  if (Math.abs(dx)>outer || Math.abs(dy)>outer) return [0,0];
  const r=Math.hypot(dx,dy);
  if (r<.5 || r>=outer) return [0,0];
  const rm=storm.radiusKm || clamp(95-storm.wind+.8*(Math.abs(storm.lat)-15),18,110);
  const speed=(r < rm ? storm.wind * r/rm : storm.wind*(rm/r)**(.75-.25*age))*(1-smooth((r-outer*.6)/(outer*.4)));
  const spin=storm.lat<0?-1:1, adv=speed>0?.5*Math.min(1,rm/r):0;
  // 0.34 rad (~20 degrees) of inflow relative to the tangent.
  return [
    speed*(-.9427546655*dy/r*spin-.3334870921*dx/r) + adv*(storm.steering?.u || 0),
    speed*( .9427546655*dx/r*spin-.3334870921*dy/r) + adv*(storm.steering?.v || 0)
  ];
}

export function makeWindField(grid, storms = []) {
  const active=storms.filter(s=>!s.ended && Number.isFinite(s.lon+s.lat+s.wind) && s.wind>0);
  let coarseU,coarseV;
  // Some simulations already add the cyclone to their coarse grid. Remove
  // that contribution before sampling the sub-grid, continuous vortex.
  if (grid?.includesVortices && active.length) {
    coarseU=Float32Array.from(grid.u);coarseV=Float32Array.from(grid.v);
    for (const s of active) {
      const limit=500+1000*clamp((s.ageHours??24)/96,0,1);
      const south=Math.max(0,Math.floor((s.lat-limit/110.57-grid.south)/grid.step));
      const north=Math.min(grid.rows-1,Math.ceil((s.lat+limit/110.57-grid.south)/grid.step));
      for (let row=south;row<=north;row++) {
        const lat=grid.south+row*grid.step;
        for (let col=0;col<grid.cols;col++) {
          const k=row*grid.cols+col,[u,v]=circulation(s,grid.west+col*grid.step,lat);
          const friction=grid.land?.[k] ? .7 : 1;
          coarseU[k]-=u*friction;coarseV[k]-=v*friction;
        }
      }
    }
  }
  return (lon,lat,sample=locator(grid,lon,lat)) => {
    let u=valueAt(coarseU || grid?.u,sample), v=valueAt(coarseV || grid?.v,sample);
    // No synthetic background in an observation-only frame or beyond a regional grid.
    if (!sample && !active.length) return [0,0];
    u=u??0;v=v??0;
    const landWeight=sample && grid?.land ? (grid.land[sample.fy<.5 ? (sample.fx<.5?sample.i0:sample.i1):(sample.fx<.5?sample.i2:sample.i3)] ? .7 : 1):1;
    for(const s of active){const vel=circulation(s,lon,lat);u+=landWeight*vel[0];v+=landWeight*vel[1];}
    return [u,v];
  };
}

const palettes = {
  rain: { label:"강수", unit:"mm/h", min:0, max:50, stops:[[218,235,217],[155,214,204],[70,171,198],[74,110,187],[126,83,176],[173,59,133]] },
  wind: { label:"풍속", unit:"m/s", min:0, max:40, stops:[[161,221,219],[109,203,200],[81,162,174],[179,144,127],[230,129,78],[139,80,126]] },
  temp: { label:"수온", unit:"°C", min:12, max:32, stops:[[88,124,187],[76,177,201],[140,212,198],[246,218,141],[246,165,87],[218,99,72]] },
  humidity: { label:"습도", unit:"%", min:25, max:100, stops:[[232,190,145],[239,216,175],[195,221,200],[125,205,207],[67,164,186],[56,120,168]] },
  pressure: { label:"기압", unit:"hPa", min:960, max:1040, stops:[[127,125,183],[149,160,193],[184,206,209],[221,228,200],[230,200,159],[209,161,116]] },
  shear: { label:"바람시어", unit:"m/s", min:0, max:30, stops:[[159,220,211],[102,190,185],[119,170,191],[147,149,187],[195,138,163],[185,106,135]] }
};

export function scaleFor(layer) { return palettes[layer] || palettes.wind; }
export function shade(layer,value) {
  const {min,max,stops}=scaleFor(layer);
  const x=clamp((value-min)/(max-min),0,1)*(stops.length-1);
  const i=Math.min(stops.length-2,Math.floor(x)), f=x-i;
  const a=stops[i],b=stops[i+1];
  return [Math.round(mix(a[0],b[0],f)),Math.round(mix(a[1],b[1],f)),Math.round(mix(a[2],b[2],f))];
}
export function trackColor(wind) {
  if (!Number.isFinite(wind)) return "#536c80";
  if (wind < 17) return "#217f94";
  if (wind < 25) return "#df8940";
  if (wind < 33) return "#dd663e";
  if (wind < 44) return "#c54558";
  return "#8d396f";
}

