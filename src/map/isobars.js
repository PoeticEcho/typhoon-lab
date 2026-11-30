import { sampleGrid } from "./map-field.js";

const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
const edges = [[0, 1], [1, 2], [2, 3], [3, 0]];

export function drawIsobars(ctx, camera, grid) {
  if (!grid?.pressure) return;
  const step = 16;
  const cols = Math.ceil(camera.width / step) + 1;
  const rows = Math.ceil(camera.height / step) + 1;
  const field = Array.from({length: rows}, (_, y) =>
    Array.from({length: cols}, (_, x) => sampleGrid(grid, "pressure", ...camera.geo(x * step, y * step)))
  );
  const labels = [];
  ctx.save();
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = "#24455ba0";
  ctx.font = "650 10px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let pressure = 864; pressure <= 1056; pressure += 8) {
    ctx.beginPath();
    let label;
    for (let y = 0; y < rows - 1; y++) for (let x = 0; x < cols - 1; x++) {
      const values = corners.map(([dx, dy]) => field[y + dy][x + dx]);
      if (values.some(v => !Number.isFinite(v))) continue;
      const crossings = [];
      for (const [a, b] of edges) {
        if ((values[a] < pressure) === (values[b] < pressure)) continue;
        const t = (pressure - values[a]) / (values[b] - values[a]);
        crossings.push([0, 1].map(axis => (corners[a][axis] + t * (corners[b][axis] - corners[a][axis]) + (axis ? y : x)) * step));
      }
      if (!crossings.length) continue;
      if (crossings.length === 4 &&
          (values[0] < pressure) === (values.reduce((sum, v) => sum + v, 0) / 4 < pressure)) {
        crossings.push(crossings.shift());
      }
      for (let i = 0; i < crossings.length; i += 2) {
        const [a, b] = crossings.slice(i, i + 2);
        ctx.moveTo(...a);
        ctx.lineTo(...b);
        if (!label && a[0] > 30 && a[0] < camera.width - 42 && a[1] > 52 && a[1] < camera.height - 45 &&
            labels.every(p => Math.hypot(a[0] - p[0], a[1] - p[1]) > 44)) label = a;
      }
    }
    ctx.stroke();
    if (label) labels.push([...label, pressure]);
  }
  for (const [x, y, pressure] of labels) {
    ctx.fillStyle = "#f5f3e0e8";
    ctx.fillRect(x - 15, y - 6, 30, 12);
    ctx.fillStyle = "#214450";
    ctx.fillText(String(pressure), x, y);
  }
  ctx.restore();
}
