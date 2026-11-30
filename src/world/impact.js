import { CITIES } from "../vendor/typhoon-lab/data/world.ts";
import { stormLossUsd } from "../vendor/typhoon-lab/simulation/damage-news.ts";

function bucket() {
  return { score: 0, exposure: 0, cities: new Map(), cells: new Set(), damagedCities: 0 };
}

function addImpact(target, cellIndex, population, wind, added, shares, gale) {
  target.score += added;
  const newExposure = gale && !target.cells.has(cellIndex);
  if (newExposure) {
    target.cells.add(cellIndex);
    target.exposure += population;
  }
  const ratio = added / population;
  for (const {city, share} of shares) {
    let row = target.cities.get(city);
    if (!row) {
      row = {score: 0, exposure: 0, wind: 0};
      target.cities.set(city, row);
    }
    if (row.score === 0 && added > 0) target.damagedCities++;
    row.score += ratio * share;
    if (newExposure) row.exposure += share;
    row.wind = Math.max(row.wind, wind);
  }
}

function totals(target) {
  return {
    loss: stormLossUsd(target.score),
    exposure: Math.round(target.exposure),
    cityCount: target.damagedCities,
  };
}

function cityRows(target) {
  return [...target.cities].map(([index, row]) => {
    const city = CITIES[index];
    return {id:city.id, name:city.nameKo || city.name, lon:city.lon, lat:city.lat,
      loss:stormLossUsd(row.score), exposure:Math.round(row.exposure), wind:row.wind};
  }).sort((a,b) => b.loss-a.loss || b.exposure-a.exposure || a.name.localeCompare(b.name, "ko"));
}

export function cycloneImpactLedger() {
  const all = bucket();
  const byStorm = new Map();
  return {
    record(id, cellIndex, population, wind, added, shares, gale) {
      if (!byStorm.has(id)) byStorm.set(id, bucket());
      addImpact(all, cellIndex, population, wind, added, shares, gale);
      addImpact(byStorm.get(id), cellIndex, population, wind, added, shares, gale);
    },
    summary: () => totals(all),
    report(storms) {
      return {
        ...totals(all),
        cities: cityRows(all),
        storms: storms.map(storm => {
          const data = byStorm.get(storm.id) ?? bucket();
          return {...storm, ...totals(data), cities:cityRows(data)};
        }).sort((a,b) => b.loss-a.loss || b.exposure-a.exposure || b.id-a.id),
      };
    },
  };
}
