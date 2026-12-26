import test from 'node:test';
import assert from 'node:assert/strict';
import { AtlasCamera } from '../src/map/map-geometry.js';
import { makeWindField, sampleGrid, shade } from '../src/map/map-field.js';
import { buildFieldImage } from '../src/map/map-ink.js';

function gridAt(west) {
  const cols = 18, rows = 14, length = cols * rows;
  return {
    cols, rows, west, south: 6, step: 2, includesVortices: true,
    land: Uint8Array.from({length}, (_, i) => i % 7 === 0),
    temp: Float32Array.from({length}, (_, i) => 20 + i % 12),
    u: Float32Array.from({length}, (_, i) => 3 + i % 10),
    v: Float32Array.from({length}, (_, i) => Math.cos(i) * 4),
  };
}

// This reference projects every pixel independently, with no frame history.
function reference(camera, grid, layer, wind, width, height) {
  const expected = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [lon, lat] = camera.geo((x + .5) / width * camera.width, (y + .5) / height * camera.height);
    const value = layer === 'wind' ? Math.hypot(...wind(lon, lat)) : sampleGrid(grid, layer, lon, lat);
    const land = sampleGrid(grid, 'land', lon, lat) > .5;
    if (value === null || (layer === 'temp' && land)) continue;
    const alpha = layer === 'wind' ? (land ? 50 : 112) : (land ? 125 : 192);
    expected.set([...shade(layer, value), alpha], (y * width + x) * 4);
  }
  return expected;
}

test('map reuses coordinates but updates weather, land and missing values on every frame', () => {
  let pixels, allocations = 0;
  const context = {
    createImageData(width, height) {
      allocations++;
      return { data: new Uint8ClampedArray(width * height * 4) };
    },
    putImageData(image) { pixels = image.data.slice(); },
  };
  const canvas = { getContext: () => context };
  const camera = new AtlasCamera();
  camera.resize(167, 131);
  camera.center(139, 19, 38);
  function draw(grid, layer, storms = []) {
    const wind = makeWindField(grid, storms);
    assert.ok(buildFieldImage(canvas, camera, grid, layer, wind));
    assert.deepEqual(pixels, reference(camera, grid, layer, wind, canvas.width, canvas.height));
    return pixels;
  }
  const first = gridAt(122), second = gridAt(122);
  const storm = {lon: 139, lat: 19, wind: 29};
  const a = draw(first, 'wind', [storm]);
  const b = draw(second, 'wind', [{...storm, lon: 141}]);
  assert.notDeepEqual(a, b);
  const temp = draw(first, 'temp');
  second.land.fill(0);
  second.temp.fill(NaN, 60, 100);
  assert.notDeepEqual(draw(second, 'temp'), temp);
  assert.equal(allocations, 1);

  camera.moveBy(8, 2);
  draw(second, 'temp');
  camera.zoomAt(1.6);
  draw(second, 'wind');
  camera.resize(140, 200);
  draw(second, 'wind');
  draw(gridAt(128), 'temp');
  camera.center(-179, 20, 40);
  draw(gridAt(162), 'wind');
});
