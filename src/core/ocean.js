import { coast } from "../content/coast.js";

export const bounds = { west: 120, east: 165, south: -2, north: 29 };
export const seas = [
  { name: "필리핀해", lat: 16, lon: 140 },
  { name: "마리아나 동쪽", lat: 14, lon: 150 },
  { name: "적도 위 바다", lat: 0, lon: 140 },
];
export const defaults = {
  temp: 27,
  humidity: 65,
  shear: 9,
  lat: 16,
  lon: 140,
  seeded: false,
  land: false,
};
export const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(high, n));
export const coordinates = (lat, lon) =>
  (lat === 0
    ? "적도"
    : (lat < 0 ? "남위 " : "북위 ") + Math.abs(lat).toFixed(1) + "°") +
  " · 동경 " +
  Number(lon).toFixed(1) +
  "°";
export function isLand(lon, lat) {
  return coast.some((points) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [x, y] = points[i],
        [px, py] = points[j];
      if (y > lat !== py > lat && lon < ((px - x) * (lat - y)) / (py - y) + x)
        inside = !inside;
    }
    return inside;
  });
}
export function locationWeight(lat) {
  const t = clamp(Math.abs(lat) / 10);
  return t * t * (3 - 2 * t);
}
export function normalize(raw = {}) {
  const number = (key, min, max) =>
    Number.isFinite(raw[key]) ? clamp(raw[key], min, max) : defaults[key];
  return {
    temp: number("temp", 22, 32),
    humidity: number("humidity", 35, 95),
    shear: number("shear", 0, 30),
    lat: number("lat", bounds.south, bounds.north),
    lon: number("lon", bounds.west, bounds.east),
    seeded: raw.seeded === true,
    land: raw.land === true,
  };
}
export function newSea() {
  let lon = 133 + Math.floor(Math.random() * 23),
    lat = 8 + Math.floor(Math.random() * 14);
  if (isLand(lon, lat)) {
    lon = 140;
    lat = 16;
  }
  return normalize({
    ...defaults,
    lon,
    lat,
    temp: 25 + Math.floor(Math.random() * 6),
    humidity: 50 + Math.floor(Math.random() * 7) * 5,
    shear: 3 + Math.floor(Math.random() * 16),
    land: isLand(lon, lat),
  });
}
