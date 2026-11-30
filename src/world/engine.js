import {cycloneImpactLedger} from "./impact.js";
import {trackChallenges} from "./challenges.js";
import {noteEncounters} from "./encounters.js";
import {offsetKm} from "../vendor/typhoon-lab/simulation/geo.ts";
import {INTERACTION_RANGE_KM,createGame, stepGame, placeTool, placeFormation, setGenesis, setClimate, setSeason, loadHistoric, setHistoricEnvironment, steeringFlow, GRID_COLS,GRID_ROWS,GRID_STEP,STEP_HOURS,MAX_ACTIVE_EFFECTS} from '../vendor/typhoon-lab/simulation/engine.ts';
import {typhoonById} from '../vendor/typhoon-lab/data/typhoons.ts';

export const LOG_VERSION=1;
export const freshWorld=(seed=20261022,day=226)=>({version:LOG_VERSION,seed,day,tick:0,commands:[]});
export function openWorld(log=freshWorld(), adult=false){
  const state = createGame(log.seed,log.day);
  const impact = adult ? cycloneImpactLedger() : null;
  if (impact) state.onCycloneImpact = impact.record;
  return {impact,challenge:adult ? trackChallenges() : null,encounters:new Map(),state,log:freshWorld(log.seed,log.day)};
}
export function place(world,command){
  const s=world.state;
  let result;
  switch(command.kind){
    case 'place': result=command.tool==='formation'?placeFormation(s,'typhoon',command.lon,command.lat):placeTool(s,command.tool,command.lon,command.lat);break;
    case 'brush': {
      const {tool, lon, lat, amount} = command;
      if (!Number.isInteger(amount) || amount < 2 || amount > 3 ||
          s.effects.filter(effect => !effect.formation).length + amount > MAX_ACTIVE_EFFECTS)
        return {ok:false, reason:'brush-limit'};
      result = placeTool(s,tool,lon,lat);
      if (result.ok) for (let i=1; i<amount; i++) placeTool(s,tool,lon,lat);
      break;
    }
    case 'genesis': result=setGenesis(s,command.on);break;
    case 'climate': result=setClimate(s,command.key,command.value);break;
    case 'season': result=setSeason(s,command.day);break;
    case 'historic': result=loadHistoric(s,command.id,command.offsetHours);break;
    default: return {ok:false,reason:'Unknown command'};
  }
  if(result.ok)world.log.commands.push({...command,tick:s.tick});
  return result;
}
export async function prepareHistory(id,lookup){
  if(lookup&&typhoonById(id))setHistoricEnvironment(id,await lookup(id));
}
export function stepWorld(world,ticks){
  for(let i=0;i<ticks;i++){
    const s=world.state;
    noteEncounters(world.encounters,s.storms,s.hours,INTERACTION_RANGE_KM,offsetKm);
    stepGame(s);
    world.challenge?.step(s,STEP_HOURS);
  }
  world.log.tick=world.state.tick;
}
export async function restoreWorld(log,lookup,onProgress=()=>{},adult=false){
  const valid=log?.version===LOG_VERSION&&Number.isInteger(log.seed)&&Number.isInteger(log.tick)&&log.tick>=0&&Array.isArray(log.commands);
  if(!valid)return openWorld(undefined,adult);
  const world=openWorld(log,adult);
  let index=0,slice=performance.now();
  for(let tick=0;tick<=log.tick;tick++){
    while(index<log.commands.length&&log.commands[index].tick<=tick){
      const command=log.commands[index++];
      if(command.kind==='historic')await prepareHistory(command.id,lookup);
      place(world,command);
    }
    if(tick<log.tick)stepWorld(world,1);
    if(performance.now()-slice>90){
      onProgress(tick,log.tick);
      await new Promise(resolve=>setTimeout(resolve,0));
      slice=performance.now();
    }
  }
  return world;
}
function stormName(storm) {
  return typhoonById(storm.record?.typhoonId)?.nameKo ||
    (storm.sourceLowId < 0 ? "자연 태풍 " : "내 태풍 ") + storm.id;
}
function packStorm(state,s,ended=false){
  const name=stormName(s);
  const track=s.history.map(p=>({lon:p.lon,lat:p.lat,wind:p.wind,hour:p.hour,pressure:p.pressure,speed:p.movementSpeedKmh,galeRadiusKm:p.galeRadiusKm,stage:p.stage}));
  if(!track.length||track.at(-1).lon!==s.lon||track.at(-1).lat!==s.lat)track.push({lon:s.lon,lat:s.lat,wind:s.wind,hour:s.endedHour??state.hours,pressure:s.pressure,speed:s.movementSpeedKmh});
  return {id:s.id,name,natural:s.sourceLowId < 0,ageHours:s.ageHours,endedHour:s.endedHour,mergedIntoId:s.mergedIntoId,lon:s.lon,lat:s.lat,wind:s.wind,movementSpeedKmh:s.movementSpeedKmh,peakWind:s.peakWind,pressure:s.pressure,track,radiusKm:s.radiusKm,galeRadiusKm:s.galeRadiusKm,steering:ended?{u:0,v:0}:steeringFlow(state,s),ended,endReason:s.endReason,stage:s.stage,record:s.record};
}
export function worldFrame(world) {
  const s=world.state;
  const grid={cols:GRID_COLS,rows:GRID_ROWS,step:GRID_STEP,west:s.grid[0].lon,south:s.grid[0].lat,includesVortices:true};
  for(const k of ['u','v','temp','humidity','pressure','shear'])grid[k]=new Float32Array(s.grid.length);
  if(world.challenge) for(const key of ['rain','updraft']) grid[key]=new Float32Array(s.grid.length);
  grid.land=new Uint8Array(s.grid.length);
  s.grid.forEach((c,i)=>{
    if(world.challenge){grid.rain[i]=c.rain;grid.updraft[i]=c.updraft;}
    grid.u[i]=c.u;grid.v[i]=c.v;grid.temp[i]=c.temperature;grid.humidity[i]=c.humidity*100;grid.pressure[i]=c.pressure;grid.shear[i]=c.shear;grid.land[i]=Number(c.land);
  });
  const storms=[...s.stormArchive.slice(-6).map(x=>packStorm(s,x,true)),...s.storms.map(x=>packStorm(s,x))];
  return {grid,storms,impact:world.impact?.summary(),challenge:world.challenge?.earned,effects:s.effects.map(({id,type,lon,lat,radiusKm})=>({id,type,lon,lat,radiusKm})),candidates:s.candidates,genesisSite:s.genesis.lastSite,climate:s.climate,day:s.startDayOfYear,genesis:s.genesis.enabled,elapsed:s.hours,historic:s.historic.map(x=>({...x})),log:world.log};
}
export function buffersOf(frame){return Object.values(frame.grid).filter(ArrayBuffer.isView).map(x=>x.buffer);}


export function worldImpact(world) {
  const state = world.state;
  return world.impact?.report([...state.stormArchive,...state.storms].map(storm => ({
    id:storm.id, name:stormName(storm), recordId:storm.record?.typhoonId,
    peakWind:storm.peakWind, stage:storm.stage, endReason:storm.endReason,
  })));
}

export function worldJournal(world,id){
  const s=world.state, all=[...s.stormArchive,...s.storms];
  const storm=all.find(a=>a.id===id);
  const list=s.stormArchive.map(a=>({id:a.id,name:stormName(a),endReason:a.endReason}));
  if(!storm)return {list};
  const encounters=[...world.encounters.values()].flat().filter(a=>a.ids.includes(id));
  const merges=s.stormArchive.filter(a=>a.endReason==="merged"&&(a.id===id||a.mergedIntoId===id))
    .map(a=>({from:a.id,into:a.mergedIntoId,hour:a.endedHour}));
  const related=new Set([...encounters.flatMap(a=>a.ids),...merges.flatMap(a=>[a.from,a.into])]);
  related.delete(id);
  return {list,storm:packStorm(s,storm,storm.endedHour!=null),encounters,merges,
    others:all.filter(a=>related.has(a.id)).map(a=>packStorm(s,a,a.endedHour!=null))};
}
