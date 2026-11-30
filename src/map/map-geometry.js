import { coasts } from "./coast-data.js";

export const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
export const DEG = Math.PI / 180;
export const wrapLon = (lon) => ((lon + 180) % 360 + 360) % 360 - 180;
export const lonDelta = (lon, anchor) => wrapLon(lon - anchor);
const band = (lat) => clamp(Math.floor(lat + 90), 0, 179);

// Bucket polygon envelopes by latitude, so landfall checks along the voyage
// use exactly the same coastline and islands as the map on screen.
const byLatitude = Array.from({ length: 180 }, () => []);
for (const polygon of coasts) {
  for (let b = band(polygon[1]); b <= band(polygon[3]); b++) {
    byLatitude[b].push(polygon);
  }
}

function contains(ring, x, y) {
  let inside = false;
  for (let j = ring.length - 2, i = 0; i < ring.length; j = i, i += 2) {
    const ax = ring[i], ay = ring[i + 1], bx = ring[j], by = ring[j + 1];
    if ((ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay)) {
      inside = !inside;
    }
  }
  return inside;
}

export function isLand(lon, lat) {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) return false;
  const x = wrapLon(lon);
  for (const [west, south, east, north, rings] of byLatitude[band(lat)]) {
    if (x < west || x > east || lat < south || lat > north) continue;
    if (contains(rings[0], x, lat) && !rings.slice(1).some(hole => contains(hole, x, lat))) return true;
  }
  return false;
}

// Local equirectangular chart: equal east-west and north-south distances
// have the same scale at the parallel passing through the camera centre.
export class AtlasCamera {
  constructor() {
    this.width = 0; this.height = 0;
    this.lon = 140; this.lat = 19; this.span = 63;
  }
  resize(width, height) { this.width = width; this.height = height; this.limitLatitude(); }
  get xScale() { return Math.max(1, this.width) / this.span; }
  get yScale() { return this.xScale / Math.max(.23, Math.cos(this.lat * DEG)); }
  get bounds() {
    const latSpan = this.height / this.yScale;
    return [this.lon - this.span / 2, this.lat - latSpan / 2, this.lon + this.span / 2, this.lat + latSpan / 2];
  }
  limitLatitude() { this.lat = clamp(this.lat, -80, 80); }
  center(lon, lat, span = this.span) {
    if (Number.isFinite(lon)) this.lon = wrapLon(lon);
    if (Number.isFinite(lat)) this.lat = lat;
    if (Number.isFinite(span)) this.span = clamp(span, 3.5, 360);
    this.limitLatitude();
  }
  xyRaw(lon, lat) { return [(lon - this.lon) * this.xScale + this.width / 2, (this.lat - lat) * this.yScale + this.height / 2]; }
  xy(lon, lat) { return this.xyRaw(this.lon + lonDelta(lon, this.lon), lat); }
  geo(x, y) { return [wrapLon(this.lon + (x - this.width / 2) / this.xScale), this.lat - (y - this.height / 2) / this.yScale]; }
  moveBy(dx, dy) { this.center(this.lon - dx / this.xScale, this.lat + dy / this.yScale); }
  zoomAt(factor, x = this.width / 2, y = this.height / 2) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    const [lon, lat] = this.geo(x, y);
    this.span = clamp(this.span / factor, 3.5, 360);
    this.lon = wrapLon(lon - (x - this.width / 2) / this.xScale);
    // yScale depends on latitude. A few iterations keep the pinch midpoint
    // fixed at high latitudes as the projection scale changes.
    for (let i = 0; i < 4; i++) {
      this.lat = clamp(lat + (y - this.height / 2) / this.yScale, -80, 80);
    }
  }
}

export function drawCoastPath(ctx, camera) {
  const [left, bottom, right, top] = camera.bounds;
  const xs = camera.xScale, ys = camera.yScale;
  const yOrigin = camera.height / 2 + camera.lat * ys;
  ctx.beginPath();
  for (const [west, south, east, north, rings] of coasts) {
    if (south > top || north < bottom) continue;
    if ((east - west) * xs < .65 && (north - south) * ys < .65) continue;
    const start = Math.ceil((left - east) / 360);
    const end = Math.floor((right - west) / 360);
    for (let copy = start; copy <= end; copy++) {
      const xOrigin = camera.width / 2 + (360 * copy - camera.lon) * xs;
      for (const ring of rings) {
        ctx.moveTo(ring[0] * xs + xOrigin, yOrigin - ring[1] * ys);
        for (let i = 2; i < ring.length; i += 2) {
          ctx.lineTo(ring[i] * xs + xOrigin, yOrigin - ring[i + 1] * ys);
        }
        ctx.closePath();
      }
    }
  }
}

