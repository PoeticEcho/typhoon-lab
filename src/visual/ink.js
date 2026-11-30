// Primitives shared by the two moving field-guide illustrations.
export const INK = "#214f58";
export const TAU = Math.PI * 2;
export const clamp = (value, low = 0, high = 1) =>
  Math.max(low, Math.min(high, value));
export const mix = (a, b, t) => a + (b - a) * t;
export const fract = (value) => value - Math.floor(value);
export const noise = (index, salt = 0) =>
  fract(Math.sin(index * 91.17 + salt * 47.23 + 12.67) * 43758.5453);

export function line(ctx, points, color, width = 1, dash = []) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++)
    ctx.lineTo(points[i][0], points[i][1]);
  ctx.setLineDash(dash);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
  if (dash.length) ctx.setLineDash([]);
}

export function dot(ctx, x, y, radius, color) {
  if (radius <= 0) return;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

export function arrowhead(ctx, x, y, direction, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(direction);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.52);
  ctx.lineTo(-size * 0.76, 0);
  ctx.lineTo(-size, size * 0.52);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function arrow(ctx, x0, y0, x1, y1, color, weight, head) {
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  line(
    ctx,
    [
      [x0, y0],
      [x1 - dx * head * 0.6, y1 - dy * head * 0.6],
    ],
    color,
    weight,
  );
  arrowhead(ctx, x1, y1, angle, head, color);
}

export function label(
  ctx,
  text,
  x,
  y,
  size,
  align = "left",
  color = INK,
  paper = false,
) {
  ctx.save();
  ctx.font = `600 ${size}px "Apple SD Gothic Neo", "Noto Sans CJK KR", system-ui, sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = align;
  if (paper) {
    const width = ctx.measureText(text).width;
    const left =
      align === "center" ? x - width / 2 : align === "right" ? x - width : x;
    const pad = size * 0.38;
    ctx.fillStyle = "rgba(255, 251, 230, .92)";
    ctx.beginPath();
    if (ctx.roundRect)
      ctx.roundRect(
        left - pad,
        y - size * 0.75,
        width + pad * 2,
        size * 1.55,
        size * 0.34,
      );
    else ctx.rect(left - pad, y - size * 0.75, width + pad * 2, size * 1.55);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function newSurface(canvas, width, height) {
  if (typeof OffscreenCanvas === "function")
    return new OffscreenCanvas(width, height);
  const surface = canvas.ownerDocument?.createElement("canvas");
  if (!surface) return null;
  surface.width = width;
  surface.height = height;
  return surface;
}

// A small repeatable paper-grain tile keeps motion independent of random numbers.
const grain = new WeakMap();
export function paperGrain(ctx, width, height) {
  let pattern = grain.get(ctx);
  if (pattern === undefined) {
    const tile = newSurface(ctx.canvas, 120, 100);
    const t = tile?.getContext("2d");
    if (!t) return;
    for (let i = 0; i < 490; i++) {
      t.fillStyle =
        i % 3 ? "rgba(34, 86, 86, .09)" : "rgba(255, 254, 227, .38)";
      t.fillRect(
        noise(i, 1) * 120,
        noise(i, 2) * 100,
        0.7 + noise(i, 3) * 0.9,
        0.7,
      );
    }
    pattern = ctx.createPattern(tile, "repeat");
    grain.set(ctx, pattern);
  }
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
  }
}
