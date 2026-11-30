import {
  INK,
  TAU,
  clamp,
  mix,
  fract,
  noise,
  line,
  dot,
  arrow,
  arrowhead,
  label,
  newSurface,
  paperGrain,
} from "./ink.js";

const backgrounds = new WeakMap();
const CLOUD_TOP = "#fffae6";
const OCEAN_INK = "#316f76";
const MAP_CENTER_Y = 0.51;

function sceneSize(canvas, options) {
  const rect = canvas.getBoundingClientRect?.();
  const w = options.width ?? rect?.width ?? canvas.clientWidth ?? canvas.width;
  const h =
    options.height ?? rect?.height ?? canvas.clientHeight ?? canvas.height;
  return [Math.round(w), Math.round(h)];
}

function conditions(input) {
  const numeric = (key, fallback) =>
    Number.isFinite(input[key]) ? input[key] : fallback;
  return {
    temp: numeric("temp", 27),
    humidity: numeric("humidity", 55),
    shear: Math.max(0, numeric("shear", 5)),
    lat: numeric("lat", 16),
    lon: numeric("lon", 140),
    hour: numeric("hour", 0),
    pressure: numeric("pressure", 1010),
    wind: Math.max(0, numeric("wind", 0)),
    stage: input.stage ?? "quiet",
    seeded: !!input.seeded,
    land: !!input.land,
    evaporation: clamp(numeric("evaporation", 0.25)),
    cloud: clamp(numeric("cloud", 0.2)),
    offset: clamp(numeric("offset", 0.12)),
    organization: clamp(numeric("organization", 0)),
  };
}

function verticalGradient(ctx, y0, y1, stops) {
  const gradient = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

// A distant cloud bank remains faint so it is distinct from the local experiment.
function distantBank(ctx, w, h, water) {
  ctx.fillStyle = "rgba(255, 249, 221, .61)";
  ctx.beginPath();
  ctx.moveTo(0, water);
  for (let i = 0; i < 31; i++) {
    const left = (i * w) / 30;
    const height = (0.007 + noise(i, 6) * 0.023) * h;
    ctx.quadraticCurveTo(
      left + w / 58,
      water - height,
      left + w / 30,
      water - h * 0.006,
    );
  }
  ctx.lineTo(w, water + 2);
  ctx.lineTo(0, water + 2);
  ctx.fill();
}

function sideBackdrop(ctx, w, h, f) {
  const water = h * 0.735,
    u = Math.min(w / 600, h / 300);
  ctx.fillStyle = verticalGradient(ctx, 0, water, [
    [0, "#c0e4df"],
    [0.62, "#dceee0"],
    [1, "#f8efce"],
  ]);
  ctx.fillRect(0, 0, w, water + 1);
  dot(ctx, w * 0.82, h * 0.23, Math.min(w * 0.086, h * 0.2), "#f3da9c");
  ctx.strokeStyle = "rgba(255, 251, 232, .57)";
  ctx.lineWidth = Math.max(0.7, u);
  for (let i = 0; i < 5; i++) {
    const x = (0.12 + 0.18 * i) * w,
      y = (0.08 + noise(i, 1) * 0.22) * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + w * 0.021,
      y - h * 0.013,
      x + w * 0.035,
      y + h * 0.008,
      x + w * 0.058,
      y - h * 0.008,
    );
    ctx.stroke();
  }
  distantBank(ctx, w, h, water);
  const warmth = clamp((f.temp - 22) / 10);
  ctx.fillStyle = verticalGradient(ctx, water, h, [
    [0, warmth > 0.5 ? "#90d7c6" : "#89cbd0"],
    [0.28, warmth > 0.5 ? "#71c8ba" : "#65b7c6"],
    [1, warmth > 0.5 ? "#418e93" : "#43899d"],
  ]);
  ctx.fillRect(0, water, w, h - water);
  for (let k = 0; k < 6; k++) {
    const p = (k + 1) / 7,
      y = water + (h - water) * p;
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, y);
    ctx.bezierCurveTo(
      w * 0.18,
      y - h * 0.043,
      w * 0.36,
      y + h * 0.067,
      w * 0.55,
      y + h * 0.012,
    );
    ctx.bezierCurveTo(
      w * 0.72,
      y - h * 0.042,
      w * 0.91,
      y + h * 0.026,
      w * 1.07,
      y - h * 0.01,
    );
    ctx.strokeStyle =
      k % 2 ? "rgba(29, 107, 113, .19)" : "rgba(218, 243, 217, .34)";
    ctx.lineWidth = Math.max(1, u * (k % 3 === 0 ? 3 : 1.15));
    ctx.stroke();
  }
  for (let i = 0; i < 41; i++) {
    const x = noise(i, 3) * w,
      y = water + (0.015 + noise(i, 8) * 0.91) * (h - water);
    line(
      ctx,
      [
        [x, y],
        [x + (0.006 + noise(i, 9) * 0.015) * w, y - 0.8 * u],
      ],
      "rgba(222, 243, 216, .48)",
      Math.max(0.65, u),
    );
  }
  const surface = [];
  for (let i = 0; i <= 100; i++)
    surface.push([(w * i) / 100, water + Math.sin(i * 0.45) * h * 0.004]);
  line(ctx, surface, "#397e80", Math.max(1.1, u * 1.25));
  if (f.land) coastSide(ctx, w, h, water);
}

function coastSide(ctx, w, h, water) {
  ctx.beginPath();
  ctx.moveTo(w * 0.26, water + h * 0.04);
  ctx.bezierCurveTo(
    w * 0.42,
    water,
    w * 0.54,
    water - h * 0.09,
    w * 0.65,
    water - h * 0.06,
  );
  ctx.bezierCurveTo(
    w * 0.77,
    water - h * 0.045,
    w * 0.86,
    water - h * 0.17,
    w,
    water - h * 0.12,
  );
  ctx.lineTo(w, h);
  ctx.lineTo(w * 0.48, h);
  ctx.closePath();
  ctx.fillStyle = "#d9cca1";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.34, water + h * 0.01);
  ctx.bezierCurveTo(
    w * 0.53,
    water - h * 0.115,
    w * 0.62,
    water - h * 0.015,
    w * 0.72,
    water - h * 0.074,
  );
  ctx.bezierCurveTo(
    w * 0.82,
    water - h * 0.13,
    w * 0.92,
    water - h * 0.15,
    w,
    water - h * 0.12,
  );
  ctx.lineTo(w, water - h * 0.09);
  ctx.bezierCurveTo(
    w * 0.68,
    water - h * 0.04,
    w * 0.63,
    water - h * 0.045,
    w * 0.34,
    water + h * 0.01,
  );
  ctx.fillStyle = "#8aa585";
  ctx.fill();
}

function vapor(ctx, w, h, f, t, reduced, u, highlight) {
  const n = highlight
    ? Math.round(4 + 56 * f.evaporation ** 2 * (0.55 + 0.45 * clamp(f.hour / 4)))
    : Math.round(3 + 22 * f.evaporation);
  for (let i = 0; i < n; i++) {
    const base = (0.08 + ((i + 0.5) / n) * (f.land ? 0.24 : 0.84)) * w;
    const p = fract(
      noise(i, 11) + (reduced ? 0 : t * (highlight ? 0.42 + noise(i, 6) * 0.15 : 0.08 + noise(i, 6) * 0.05)),
    );
    const x = base + Math.sin(p * 5 + i) * w * 0.007;
    const y = h * (0.728 - p * (highlight ? 0.16 + noise(i, 15) * 0.27 : 0.065 + noise(i, 15) * 0.115));
    const r = highlight ? Math.max(2, u * 3.05) : (0.95 + noise(i, 4) * 1.38) * u * (1 - p * 0.25);
    if (i % 3 === 1 && p > 0.13) {
      dot(
        ctx,
        x - u * 0.65,
        y + 3.8 * u,
        Math.max(0.45, r * 0.47),
        "rgba(49, 140, 138, .41)",
      );
      dot(
        ctx,
        x - u * 0.85,
        y + 6.3 * u,
        Math.max(0.33, r * 0.32),
        "rgba(49, 140, 138, .28)",
      );
    }
    dot(
      ctx,
      x,
      y,
      Math.max(0.65, r),
      highlight ? "#167b85" : `rgba(29, 129, 133, ${(0.23 + 0.64 * Math.sin(Math.PI * p)).toFixed(2)})`,
    );
  }
}

function moistureMarks(ctx, w, h, f, time, u) {
  const humid = f.humidity >= 65;
  const tint = ctx.createRadialGradient(w*.51, h*.39, 0, w*.51, h*.39, Math.max(w, h)*.49);
  tint.addColorStop(0, humid ? "#86cdd65c" : "#e3a65c34");
  tint.addColorStop(1, "#fff8dc00");
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h*.73);
  const count = Math.round(6 + 52 * clamp((f.humidity - 37) / 55) ** 2);
  for (let i = 0; i < count; i++) {
    const x = w * (0.1 + .8*fract(noise(i, 176) + time*.043));
    const y = h * (.16 + .46*noise(i, 182));
    dot(ctx, x, y, Math.max(1.45, u * 2.8), humid ? "#3e949ba9" : "#776a5299");
  }
}

function windLayer(ctx, w, h, y, speed, color, time, size, title) {
  const x = w*.085;
  label(ctx, title, x, h*y-size*1.16, size, "left", color, true);
  for (let j = 0; j < 3; j++) {
    const yy = h*y + j*Math.min(14, h*.05);
    const span = j === 0 ? w*.83 : w*.77;
    line(ctx, [[x,yy],[x+span,yy]], color+"3a", 1.25);
    const length = w*(.12+speed*.013);
    for (let i=0; i<2; i++) {
      const head = x + length + (span-length)*fract(time*(.18+speed*.022)+j*.19+i*.5);
      arrow(ctx, head-length, yy, head, yy, color, j===0 ? 2.3 : 1.5, j===0 ? 7.5 : 5.5);
    }
  }
}

// All control points use a single cloud profile. Horizontal displacement increases
// with height, leaving the base anchored at the same low-level disturbance.
function cumulus(ctx, x, y, cw, ch, tilt, depth, u) {
  const point = (a, b) => [x + a * cw - b * tilt, y + b * ch];
  const curve = (a, b, c, d, e, g) =>
    ctx.bezierCurveTo(...point(a, b), ...point(c, d), ...point(e, g));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...point(-0.7, -0.015));
  curve(-0.96, -0.01, -1.03, -0.24, -0.81, -0.3);
  curve(-0.83, -0.48, -0.64, -0.59, -0.47, -0.53);
  curve(-0.54, -0.78, -0.3, -0.94, -0.11, -0.84);
  curve(0.01, -1.13, 0.38, -1.11, 0.46, -0.89);
  curve(0.67, -0.96, 0.87, -0.82, 0.8, -0.67);
  curve(1.04, -0.67, 1.13, -0.46, 0.91, -0.4);
  curve(0.98, -0.23, 0.77, -0.13, 0.6, -0.18);
  curve(0.49, -0.02, 0.22, 0.02, 0.05, -0.045);
  curve(-0.22, 0.04, -0.52, 0.04, -0.7, -0.015);
  ctx.closePath();
  ctx.fillStyle = verticalGradient(ctx, y - ch, y, [
    [0, CLOUD_TOP],
    [0.45, "#f9f5de"],
    [0.76, "#dce6d7"],
    [1, depth > 0.65 ? "#9cbcc1" : "#bacfca"],
  ]);
  ctx.fill();
  ctx.strokeStyle = "rgba(72, 112, 116, .81)";
  ctx.lineWidth = Math.max(0.8, 1.3 * u);
  ctx.stroke();
  ctx.clip();
  for (let i = 0; i < 20; i++) {
    const a = -1 + noise(i, 8) * 2,
      b = -0.05 - noise(i, 13) * 0.32,
      [px, py] = point(a, b);
    line(
      ctx,
      [
        [px, py],
        [px + (0.018 + noise(i, 1) * 0.055) * cw, py - 0.018 * ch],
      ],
      "rgba(72, 116, 123, .22)",
      Math.max(0.7, u * 0.8),
    );
  }
  ctx.beginPath();
  ctx.moveTo(...point(-0.78, -0.28));
  curve(-0.64, -0.3, -0.57, -0.24, -0.56, -0.19);
  ctx.moveTo(...point(0.17, -0.72));
  curve(0.28, -0.82, 0.41, -0.79, 0.46, -0.7);
  ctx.moveTo(...point(0.42, -0.28));
  curve(0.55, -0.36, 0.69, -0.32, 0.74, -0.25);
  ctx.strokeStyle = "rgba(99, 135, 136, .44)";
  ctx.lineWidth = Math.max(0.7, u);
  ctx.stroke();
  ctx.restore();
}

function drawSide(ctx, w, h, f, t, o) {
  const u = Math.max(0.45, Math.min(w / 600, h / 290));
  const lowX = w * 0.51,
    water = h * 0.735,
    yBase = h * (0.625 - (1 - f.humidity / 100) * 0.045);
  const ch = Math.min(
    h * (0.072 + (o.focusKey === "humidity" ? 0.51 : 0.35) * f.cloud),
    w * (0.13 + (o.focusKey === "humidity" ? 0.56 : 0.45) * f.cloud),
  );
  const cw = Math.min(
    w * (0.055 + 0.105 * f.cloud),
    h * (0.15 + 0.22 * f.cloud),
  );
  const tiltScale = o.focusKey === "shear" ? 1.55 : 1;
  const tilt = Math.min(w * 0.205, h * 0.44) * f.offset * tiltScale;
  const size = clamp(u * 12.5, 10, 16),
    visible = f.cloud > 0.045;
  const isTemp = o.focusKey === "temp", isHumidity = o.focusKey === "humidity", isShear = o.focusKey === "shear";
  if (isHumidity) moistureMarks(ctx, w, h, f, o.reduced ? 0 : t, u);
  if (!isTemp && !isHumidity) vapor(ctx, w, h, f, t, o.reduced, u, false);
  if (f.seeded) {
    line(
      ctx,
      [
        [lowX, h * 0.13],
        [lowX, water],
      ],
      "rgba(72, 91, 86, .63)",
      Math.max(1, 1.2 * u),
      [u * 3.5, u * 4.7],
    );
    dot(ctx, lowX, water, 3.8 * u, "#d26c3d");
    dot(ctx, lowX, water, 1.8 * u, "#ffe9a9");
  }
  if (visible) {
    const bob = o.reduced ? 0 : Math.sin(t * 0.43) * 0.004 * h;
    // Smaller, short-lived neighbouring clouds make the clustered comparison legible.
    if (f.cloud > 0.27) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      cumulus(
        ctx,
        w * 0.77,
        h * 0.586,
        cw * 0.26,
        ch * 0.22,
        tilt * 0.16,
        0.12,
        u * 0.72,
      );
      ctx.restore();
    }
    cumulus(ctx, lowX, yBase + bob, cw, ch, tilt, f.cloud, u);
    if (f.cloud > 0.24) {
      const x = lowX + tilt * 0.18,
        y = yBase - ch * 0.18;
      for (let k = 0; k < 3; k++) {
        const a = -2.6 + k * 0.42,
          r = (0.11 + k * 0.015) * cw;
        line(
          ctx,
          [
            [x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58],
            [x + Math.cos(a) * r, y + Math.sin(a) * r],
          ],
          "#bd7640",
          Math.max(1, 1.3 * u),
        );
      }
    }
  }
  if (isTemp) {
    vapor(ctx, w, h, f, t, o.reduced, u, true);
    label(ctx, f.temp.toFixed(0) + "°C 바다", w*.5, h*.86, clamp(w*.082, 12, 19), "center", INK, true);
    return;
  }
  if (isHumidity) {
    label(ctx, "공기 속 물기 " + f.humidity.toFixed(0) + "%", w*.5, h*.084, clamp(w*.075, 11, 17), "center", INK, true);
    label(ctx, "같은 바다 " + f.temp.toFixed(0) + "°C", w*.5, h*.86, clamp(w*.075, 11, 17), "center", INK, true);
    return;
  }
  if (isShear) {
    const time = o.reduced ? 0 : t;
    windLayer(ctx, w, h, .19, 6 + f.shear, "#60457d", time, size, "높은 곳");
    windLayer(ctx, w, h, .57, 6, "#246e77", time, size, "낮은 곳");
    return;
  }
  const x = w * 0.075,
    upperY = h * 0.235,
    lowerY = h * 0.49;
  const lower = Math.min(w * 0.092, h * 0.29),
    upper = Math.min(w * 0.3, lower * (1 + f.shear / 9));
  arrow(
    ctx,
    x,
    upperY,
    x + upper,
    upperY,
    INK,
    Math.max(1.4, 2.4 * u),
    Math.max(5.7, 8.6 * u),
  );
  arrow(
    ctx,
    x,
    lowerY,
    x + lower,
    lowerY,
    OCEAN_INK,
    Math.max(1.4, 2.4 * u),
    Math.max(5.7, 8.6 * u),
  );
  if (o.labels) {
    label(ctx, "높은 곳의 바람", x, upperY - size * 1.04, size);
    label(ctx, "낮은 곳의 바람", x, lowerY - size * 1.04, size);
    if (f.seeded)
      label(
        ctx,
        "아래쪽 중심",
        lowX + u * 10,
        water + size * 1.22,
        size * 0.95,
        "left",
        "#174952",
      );
    if (!o.compact && w >= 440) {
      dot(ctx, x, water + size * 2.35, 2.1 * u, "#1e8285");
      label(
        ctx,
        "수증기 표식",
        x + 7 * u,
        water + size * 2.35,
        size * 0.92,
        "left",
        "#164e56",
      );
      if (visible && f.offset > 0.36) {
        const sourceX = lowX + tilt + cw * 0.35,
          sourceY = yBase - ch * 0.81;
        const toX = Math.min(w * 0.93, sourceX + w * 0.105),
          toY = Math.max(h * 0.115, sourceY - h * 0.09);
        line(
          ctx,
          [
            [sourceX, sourceY],
            [toX, toY],
          ],
          "rgba(58, 89, 90, .73)",
          u,
        );
        label(
          ctx,
          "구름 꼭대기",
          toX,
          toY - size * 0.78,
          size * 0.93,
          "center",
          INK,
          true,
        );
      } else if (visible && !f.seeded && f.cloud > 0.34) {
        const startX = lowX + tilt * 0.2 + cw * 0.15,
          startY = yBase - ch * 0.23;
        const toX = Math.min(w * 0.8, startX + w * 0.17),
          toY = startY + h * 0.055;
        line(
          ctx,
          [
            [startX, startY],
            [toX - w * 0.025, toY],
            [toX, toY],
          ],
          "#996b43",
          Math.max(0.8, u),
        );
        label(
          ctx,
          "물방울이 맺히며 열이 나요",
          toX,
          toY + size * 0.95,
          size * 0.92,
          "center",
          INK,
          true,
        );
      }
    }
  }
}

function graticule(ctx, w, h, f, { labels, focusKey }) {
  const midX = w * 0.5,
    midY = h * MAP_CENTER_Y,
    latitudeLesson = focusKey === "lat",
    degreesHigh = latitudeLesson ? 50 : 13;
  const yScale = h / degreesHigh,
    xScale = yScale * Math.max(0.4, Math.cos((f.lat * Math.PI) / 180));
  const step = 5;
  for (
    let lon = Math.floor((f.lon - midX / xScale) / step) * step;
    lon <= f.lon + (w - midX) / xScale;
    lon += step
  ) {
    const x = midX + (lon - f.lon) * xScale;
    line(
      ctx,
      [
        [x, 0],
        [x, h],
      ],
      "rgba(35, 110, 113, .15)",
      0.9,
      [2, 4],
    );
  }
  for (
    let lat = Math.floor((f.lat - (h - midY) / yScale) / step) * step;
    lat <= f.lat + midY / yScale;
    lat += step
  ) {
    const y = midY - (lat - f.lat) * yScale;
    if (y < 0 || y > h || (latitudeLesson && lat !== 0 && Math.abs(lat - f.lat) < 2))
      continue;
    line(
      ctx,
      [
        [0, y],
        [w, y],
      ],
      lat === 0 ? "rgba(166, 98, 61, .72)" : "rgba(35, 110, 113, .15)",
      lat === 0 ? 1.45 : 0.9,
      lat === 0 ? [7, 4] : [2, 4],
    );
    if ((labels || latitudeLesson) && lat === 0 && y > 18 && (latitudeLesson || y < h - 18))
      label(
        ctx,
        latitudeLesson && f.lat !== 0 ? "적도 0°" : "적도",
        w * 0.045,
        y - 11,
        clamp(w * 0.024, 10, 14),
        "left",
        "#87522e",
        true,
      );
  }
}

function waterChart(ctx, w, h, f, o) {
  ctx.fillStyle = verticalGradient(ctx, 0, h, [
    [0, "#c1e1d6"],
    [0.6, "#9fd5cd"],
    [1, "#8ac7c3"],
  ]);
  ctx.fillRect(0, 0, w, h);
  // Decorative water texture. These broad contours carry no intensity or wind value.
  for (let i = 0; i < 16; i++) {
    const right = i >= 8,
      k = i % 8;
    const cx = right ? w * 1.12 : -w * 0.1,
      cy = right ? h * 0.95 : h * 0.06;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      w * (0.13 + k * 0.027),
      h * (0.2 + k * 0.056),
      right ? -0.23 : 0.28,
      0,
      TAU,
    );
    ctx.strokeStyle =
      k % 4 === 0 ? "rgba(53, 120, 116, .145)" : "rgba(54, 126, 119, .095)";
    ctx.lineWidth = k % 4 === 0 ? 1.25 : 0.8;
    ctx.stroke();
  }
  for (let i = 0; i < 28; i++) {
    const x = noise(i, 3) * w,
      y = noise(i, 9) * h;
    line(
      ctx,
      [
        [x, y],
        [x + w * 0.01, y - h * 0.006],
        [x + w * 0.021, y - h * 0.004],
      ],
      "rgba(239, 248, 219, .42)",
      1,
    );
  }
  if (f.land) {
    ctx.beginPath();
    ctx.moveTo(w * 0.12, 0);
    ctx.bezierCurveTo(
      w * 0.18,
      h * 0.25,
      w * 0.25,
      h * 0.29,
      w * 0.37,
      h * 0.39,
    );
    ctx.bezierCurveTo(
      w * 0.49,
      h * 0.48,
      w * 0.42,
      h * 0.58,
      w * 0.59,
      h * 0.65,
    );
    ctx.bezierCurveTo(w * 0.7, h * 0.69, w * 0.63, h * 0.85, w * 0.84, h);
    ctx.lineTo(w, h);
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fillStyle = "#cdd3a8";
    ctx.fill();
    ctx.strokeStyle = "#eee2bd";
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = "rgba(79,116,96,.65)";
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  graticule(ctx, w, h, f, o);
}

function puff(ctx, x, y, scale, angle, color, outline) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(-1.04, 0.07);
  ctx.bezierCurveTo(-1.25, -0.16, -0.93, -0.43, -0.69, -0.39);
  ctx.bezierCurveTo(-0.7, -0.69, -0.3, -0.75, -0.09, -0.53);
  ctx.bezierCurveTo(0.15, -0.86, 0.55, -0.73, 0.57, -0.48);
  ctx.bezierCurveTo(0.93, -0.55, 1.28, -0.29, 1.08, -0.04);
  ctx.bezierCurveTo(1.32, 0.26, 0.8, 0.51, 0.61, 0.41);
  ctx.bezierCurveTo(0.43, 0.7, 0.02, 0.67, -0.19, 0.49);
  ctx.bezierCurveTo(-0.49, 0.69, -0.75, 0.49, -0.81, 0.36);
  ctx.bezierCurveTo(-1.02, 0.43, -1.17, 0.22, -1.04, 0.07);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.75 / scale;
    ctx.stroke();
  }
  ctx.restore();
}

function spiral(cx, cy, radius, base, turn, position, direction) {
  const radiusAt = radius * (1 - 0.79 * position);
  const theta = base - direction * turn * position;
  return [cx + radiusAt * Math.cos(theta), cy + radiusAt * Math.sin(theta)];
}

function windTracks(ctx, w, h, f, t, u, o) {
  const cx = w * 0.5,
    cy = h * MAP_CENTER_Y,
    r = Math.min(w * 0.36, h * 0.435);
  const spin = clamp(Math.abs(f.lat) / 10) * clamp(f.organization + 0.12);
  const direction = f.lat < 0 ? -1 : 1;
  const highlight = o.focusKey === "lat";
  const count = f.seeded ? Math.round(5 + f.organization * (highlight ? 6 : 3)) : 5;
  for (let k = 0; k < count; k++) {
    const base = (TAU * k) / count - 0.45;
    const turn = 0.2 + spin * (highlight ? 3.8 : 2.75);
    const path = f.seeded
      ? (s) =>
          spiral(
            cx,
            cy,
            r * (0.9 + noise(k, 33) * 0.25),
            base,
            turn,
            s,
            direction,
          )
      : (s) => [
          w * (0.045 + 0.75 * noise(k, 22) + 0.15 * s),
          h * (0.12 + 0.76 * noise(k, 4) + 0.035 * Math.sin(s * 2.4 + k)),
        ];
    const dots = [];
    for (let j = 0; j <= 24; j++) dots.push(path(j / 24));
    line(
      ctx,
      dots,
      highlight ? "#347a80" : `rgba(39, 100, 106, ${0.3 + 0.23 * spin})`,
      highlight ? Math.max(1.3, u * 1.8) : Math.max(0.75, u * 0.95),
    );
    const s = o.reduced
      ? 0.4 + noise(k, 2) * 0.25
      : 0.24 + 0.58 * fract(t * 0.088 + k * 0.29);
    const a = path(s - 0.021),
      b = path(s);
    arrowhead(
      ctx,
      b[0],
      b[1],
      Math.atan2(b[1] - a[1], b[0] - a[0]),
      Math.max(4.5, u * 7.3),
      "#326773",
    );
  }
}

function cloudField(ctx, w, h, f, t, u) {
  const cx = w * 0.5,
    cy = h * MAP_CENTER_Y,
    r = Math.min(w * 0.34, h * 0.38);
  const q = f.organization,
    cover = f.cloud,
    dir = f.lat < 0 ? -1 : 1;
  const shift = Math.min(w * 0.185, h * 0.32) * f.offset;
  const count = Math.round(cover * 26);
  const modelHasEye = f.stage === "typhoon" && f.wind >= 39 && q > 0.82;
  const swirl = clamp((q * Math.abs(f.lat)) / 9);
  const rotation = t * 0.012 * dir;
  // A diffuse continuous cloud shield binds the convective cells into a
  // visible spiral only after the simulated disturbance begins organizing.
  if (swirl > 0.38 && cover > 0.32) {
    ctx.save();
    ctx.globalAlpha = clamp((swirl - 0.38) / 0.6) * cover;
    for (let arm = 0; arm < 3; arm++) {
      const left = [],
        right = [];
      for (let j = 0; j <= 25; j++) {
        const p = j / 25,
          theta = (TAU * arm) / 3 - dir * (0.15 + 2.63 * p) - rotation;
        const rr = r * (0.99 - 0.83 * p),
          delta = r * (0.018 + 0.083 * p);
        left.push([
          cx + Math.cos(theta) * (rr + delta) + shift * 0.55,
          cy + Math.sin(theta) * (rr + delta),
        ]);
        right.push([
          cx + Math.cos(theta) * (rr - delta) + shift * 0.55,
          cy + Math.sin(theta) * (rr - delta),
        ]);
      }
      const outline = left.concat(right.reverse());
      ctx.beginPath();
      ctx.moveTo(...outline[0]);
      for (const point of outline.slice(1)) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fillStyle = "#dfebdb";
      ctx.fill();
    }
    ctx.restore();
  }
  // Scattered convection gradually occupies bands around the model centre.
  for (let i = 0; i < count; i++) {
    const branch = i % 3,
      p = noise(i, 7);
    const scatterX = cx + (noise(i, 2) - 0.5) * r * 2.55 + shift;
    const scatterY = cy + (noise(i, 5) - 0.5) * r * 1.65;
    const theta = (TAU * branch) / 3 - dir * (0.15 + 2.63 * p) - rotation;
    const radius = r * (0.99 - 0.83 * p);
    const x = mix(
      scatterX,
      cx + Math.cos(theta) * radius + shift * 0.55,
      swirl,
    );
    const y = mix(scatterY, cy + Math.sin(theta) * radius, swirl);
    const size = r * (0.057 + 0.123 * cover) * (1 + p * 0.38);
    const angle =
      swirl * (theta + Math.PI / 2) + (1 - swirl) * (0.45 - noise(i, 3));
    puff(ctx, x + u * 1.7, y + u * 2.1, size, angle, "rgba(56, 108, 114, .20)");
    puff(
      ctx,
      x,
      y,
      size,
      angle,
      i % 4 === 0 ? "#e9eedb" : "#f7f2db",
      "rgba(71, 119, 122, .34)",
    );
  }
  if (q > 0.24 && cover > 0.2) {
    const core = r * (0.11 + 0.22 * cover) * q;
    puff(
      ctx,
      cx + shift * 0.52,
      cy,
      core,
      -0.3,
      "#fff7dd",
      "rgba(83, 126, 125, .4)",
    );
    if (modelHasEye) {
      dot(ctx, cx + shift * 0.48, cy, core * 0.26, "#7aa5a0");
      dot(
        ctx,
        cx + shift * 0.48 + u * 0.7,
        cy + u * 0.65,
        core * 0.19,
        "#b6d6c5",
      );
    }
  }
}

function compass(ctx, w, h, u, labels) {
  if (!labels) return;
  const x = w * 0.927,
    y = h * 0.17,
    z = clamp(u * 10.5, 7, 14);
  line(
    ctx,
    [
      [x, y + z],
      [x, y - z],
    ],
    INK,
    Math.max(0.8, u * 0.9),
  );
  arrowhead(ctx, x, y - z, -Math.PI / 2, z * 0.86, INK);
  label(ctx, "북", x, y - 2.07 * z, z * 0.98, "center");
}

function drawTop(ctx, w, h, f, t, o) {
  const u = Math.max(0.43, Math.min(w / 560, h / 285));
  const latitude = o.focusKey === "lat";
  if (latitude) {
    const size = clamp(w * .044, 11, 16);
    if (f.lat !== 0) {
      const y = h * MAP_CENTER_Y;
      line(ctx, [[0, y], [w, y]], "#356b72", 1.15, [6, 5]);
      label(ctx, (f.lat > 0 ? "북위 " : "남위 ") + Math.abs(f.lat) + "°",
        w * .045, y - 11, size, "left", INK, true);
    }
    label(ctx, "↑ 북쪽", w * .88, size * 1.08, size, "right", INK, true);
  }
  cloudField(ctx, w, h, f, o.reduced ? 0 : t, u);
  windTracks(ctx, w, h, f, t, u, o);
  if (!latitude) compass(ctx, w, h, u, o.labels);
  if (f.seeded) {
    const cx = w * 0.5,
      cy = h * MAP_CENTER_Y;
    const r = Math.max(3, u * 4.5);
    line(
      ctx,
      [
        [cx - r, cy],
        [cx + r, cy],
      ],
      "#934e32",
      Math.max(1.3, u * 1.55),
    );
    line(
      ctx,
      [
        [cx, cy - r],
        [cx, cy + r],
      ],
      "#934e32",
      Math.max(1.3, u * 1.55),
    );
    if (!latitude && o.labels && !o.compact && w >= 400) {
      const x = cx + w * 0.19,
        y = cy + h * 0.21;
      line(
        ctx,
        [
          [cx + r * 1.5, cy + r],
          [x - w * 0.03, y],
          [x, y],
        ],
        "rgba(73, 95, 91, .8)",
        Math.max(0.8, u),
      );
      label(
        ctx,
        "아래쪽 중심",
        x + u * 4,
        y,
        clamp(u * 12, 10, 15),
        "left",
        INK,
        true,
      );
    }
  }
}

function background(ctx, canvas, w, h, dpr, f, o) {
  const key = [
    o.view,
    w,
    h,
    dpr,
    f.land,
    o.labels,
    o.view === "top" ? f.lon : 0,
    o.view === "top" ? f.lat : 0,
    o.view === "top" && o.focusKey === "lat",
    o.view === "top" ? 0 : f.temp > 27,
  ].join("|");
  let entry = backgrounds.get(canvas);
  const paint = (dest) => {
    dest.lineCap = "round";
    dest.lineJoin = "round";
    if (o.view === "top") waterChart(dest, w, h, f, o);
    else sideBackdrop(dest, w, h, f);
    paperGrain(dest, w, h);
  };
  if (!entry || entry.key !== key) {
    const surface = newSurface(canvas, canvas.width, canvas.height);
    const off = surface?.getContext("2d");
    if (!off) {
      paint(ctx);
      return;
    }
    off.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(off);
    entry = { key, surface };
    backgrounds.set(canvas, entry);
  }
  ctx.drawImage(entry.surface, 0, 0, w, h);
}

/**
 * Render the same simulation frame from above or from sea level. The canvas is
 * sized in CSS pixels; callers own its CSS layout and animation clock. Use a
 * stationary time when paused. Reduced motion also freezes every tracer.
 */
export function drawScene(canvas, frame = {}, options = {}) {
  if (!canvas?.getContext) return;
  const [w, h] = sceneSize(canvas, options);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) return;
  const dpr = clamp(globalThis.devicePixelRatio || 1, 1, 2);
  const width = Math.round(w * dpr),
    height = Math.round(h * dpr);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const o = {
    focusKey: options.focusKey,
    view: options.view === "top" ? "top" : "side",
    reduced: !!options.reduced,
    compact: !!options.compact || w < 340 || h < 145,
    labels: options.labels !== false && w >= 250 && h >= 125,
  };
  const f = conditions(frame),
    t = Number.isFinite(options.time) ? options.time : 0;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  background(ctx, canvas, w, h, dpr, f, o);
  if (o.view === "top") drawTop(ctx, w, h, f, t, o);
  else drawSide(ctx, w, h, f, t, o);
  ctx.restore();
}
