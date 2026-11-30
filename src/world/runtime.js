import {openWorld,restoreWorld,place,stepWorld,worldFrame,worldJournal,worldImpact,prepareHistory} from './engine.js';
import {loadEnvironment} from '../vendor/typhoon-lab/data/environment.ts';
export function worldRuntime() {
  let world, adult = false;
  return async function respond(message,progress=()=>{}){
    let result={ok:true};
    if(message.type==='impact')return {impact:worldImpact(world)};
    if(message.type==='journal')return {journal:worldJournal(world,message.idStorm)};
    if(message.type==='start'){adult=message.adult===true;world=await restoreWorld(message.log,loadEnvironment,progress,adult);}
    else if(message.type==='new')world=openWorld(message.log,adult);
    else if(message.type==='undo'){
      if(world.log.commands.length)world=await restoreWorld({...world.log,commands:world.log.commands.slice(0,-1)},loadEnvironment,progress,adult);
    }else if(message.type==='step')stepWorld(world,Math.min(32,Math.max(1,Math.round(message.ticks))));
    else if(message.type==='command'){
      if(message.command.kind==='historic')await prepareHistory(message.command.id,loadEnvironment);
      result=place(world,message.command);
    }
    return {result,frame:worldFrame(world)};
  };
}

