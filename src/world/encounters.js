/** Retain close approaches only while both circulations exist in the coupled model. */
export function noteEncounters(log, storms, hour, range, offset) {
  for (let i=0;i<storms.length;i++) {
    const a=storms[i];
    for(const b of storms.slice(i+1)) {
      if((a.lat>=0)!==(b.lat>=0)||Math.min(a.ageHours,b.ageHours)<=0)continue;
      const {dx,dy}=offset(a.lon,a.lat,b.lon,b.lat),km=Math.hypot(dx,dy);
      if(km<=0||km>=range)continue;
      const ids=[a.id,b.id].sort((x,y)=>x-y),key=ids.join("/");
      if(!log.has(key))log.set(key,[]);
      const intervals=log.get(key);
      let item=intervals.at(-1);
      if(!item||hour-item.to>.251){item={ids,from:hour,to:hour,km,closest:hour};intervals.push(item);}
      item.to=hour;
      if(km<item.km){item.km=km;item.closest=hour;}
    }
  }
}
export function trackAt(storm,hour) {
  if(hour<storm.track[0].hour)return null;
  const track=storm.track.filter(s=>s.hour<=hour);
  const last=track.at(-1);
  return {...storm,...last,track,ended:storm.ended&&hour>=storm.endedHour};
}
