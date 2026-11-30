import assert from 'node:assert/strict';
import test from 'node:test';
import { historicRecords } from '../src/atlas/data.js';
import { impactRecords } from '../src/atlas/impacts.js';

test('reported effects link to a named regional source for every selectable archive storm', () => {
  assert.deepEqual(Object.keys(impactRecords).sort(), historicRecords.map(r => r.id).sort());
  for (const items of Object.values(impactRecords)) {
    assert.ok(items.length);
    for (const item of items) {
      assert.ok(item.summary && item.source && item.country && item.region);
      assert.equal(new URL(item.url).protocol, 'https:');
      const [lon,lat]=item.regionCenter;
      assert.ok(Number.isFinite(lon) && Math.abs(lon)<=180 && Number.isFinite(lat) && Math.abs(lat)<=90);
    }
  }
  assert.deepEqual(impactRecords['idai-2019'].map(i=>i.country),['모잠비크','짐바브웨']);
});

import { cempakaBulletin } from '../src/atlas/bulletin-example.js';
test('the dated Cempaka bulletin is a single historical analysis distinct from the live API and global tracks', () => {
  assert.ok(!historicRecords.some(r=>r.id===cempakaBulletin.id));
  assert.equal(cempakaBulletin.points.length,1);
  assert.equal(cempakaBulletin.points[0].grade,'EX');
  assert.equal(Date.parse(cempakaBulletin.issued)-Date.parse(cempakaBulletin.points[0].iso),3600000);
  assert.equal(impactRecords[cempakaBulletin.id],undefined);
});
