import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

// Run the exact offline model shipped to a phone. There is no second data set.
const page = readFileSync(new URL('../public/weather-forecast/index.html', import.meta.url), 'utf8');
const [, source] = page.match(/<script id="weather-model">([\s\S]*?)<\/script>/);
const { keys, make, W, H, compare, dist } = runInNewContext(source + '\nWeather');
const edge = ({x,y}) => x===0 || x===W || y===0 || y===H;
function seeded(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

for (const key of keys) {
  test('Weather map / ' + key + ' / 20 distributions agree with their answer keys', () => {
    const rng = seeded(9357 + keys.indexOf(key));
    const readings = new Set();
    for (let i = 0; i < 20; i++) {
      const f = make(key,rng);
      readings.add(f.sites.map(s => Math.round(s.p)).join(','));
      assert.equal(f.abc.length, 3);
      const temps = key==='cyclone' || key==='rain';
      const low = key==='typhoon' || key==='trough';
      const choices = f.abc.map(s => temps ? s.t : Math.round(s.p));
      const right = (low ? Math.min : Math.max)(...choices);
      assert.equal(choices.filter(v => v===right).length, 1, 'ambiguous observation');
      assert.ok(f.sites.filter(o => o.anchor).length >= 3);
      for (const o of f.sites) {
        assert.equal(o.p, f.p(o.x,o.y));
        if (o.anchor) assert.equal(Math.round(o.p), f.target);
      }
      const levels = [...new Set(f.lines.map(line => line.level))];
      assert.equal(levels[0] % 4, 0);
      for (let j=1; j<levels.length; j++) assert.equal(levels[j]-levels[j-1], 4);
      for (const line of f.lines) {
        const p = line.points;
        if (line.closed) assert.equal(dist(p[0],p.at(-1)), 0);
        else assert.ok(edge(p[0]) && edge(p.at(-1)), 'open contour must reach map edges');
        for (const q of p) {
          assert.ok(Math.abs(f.p(q.x,q.y)-line.level)<.02, 'contour exceeds interpolation tolerance');
        }
      }
      assert.equal(f.goal.closed, ['high','cyclone','typhoon'].includes(key));
      for (const {type,x,y} of f.centers) {
        const sign = type==='H' ? 1 : -1;
        for (const [dx,dy] of [[0,30],[30,0],[-30,0],[0,-30]]) {
          assert.ok(sign*(f.p(x,y)-f.p(x+dx,y+dy))>0);
        }
      }
      if (key==='trough') {
        assert.ok(f.lines.every(l => !l.closed));
        for (const {x,y} of f.features[0].points) {
          assert.ok(f.p(x,y)<Math.min(f.p(x-80,y),f.p(x+80,y)));
        }
      }
      if (key==='rain') {
        for (const {x,y} of f.features[0].points) {
          assert.ok(f.measure({x,y:y-70}).t < f.measure({x,y:y+70}).t);
        }
      }
      if (key==='winter') {
        assert.ok(f.p(180,240)>f.p(770,240));
        const flow = f.measure({x:440,y:334}).wind;
        assert.ok(flow>0 && flow<Math.PI/2, 'winter flow should be southeastward');
      }
    }
    assert.equal(readings.size,20);
  });
}

test('Weather map / tracing accepts either direction but rejects blanks, fragments and scribbles', () => {
  for (const key of keys) {
    const f = make(key,seeded(2712));
    for (const {points} of [f.goal,...f.features]) {
      assert.ok(compare(points,[{points}]).ok);
      assert.ok(compare(points,[{points:points.slice().reverse()}]).ok);
      assert.ok(!compare(points,[]).ok);
      assert.ok(!compare(points,[{points:points.slice(0,8)}]).ok);
      assert.ok(!compare(points,[{points:[{x:0,y:0},{x:W,y:H},{x:W,y:0}]}]).ok);
    }
  }
});
