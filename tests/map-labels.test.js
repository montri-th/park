/**
 * Province labels on the map: under the current filters (the search too) a province gets a label only when its total
 * holds at least one listing, or when it is the province the reader selected. A province at zero keeps its ground on
 * the map (the zero outline, or the hatch of a province the reading does not cover), its row in the ranking and the
 * table, and gets no label.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readText} from './helpers.js';
import {filterRows} from '../js/model.js';
import {buildAreaModel, labelPool, labelFigure} from '../js/map-layers.js';

const model = filters => { const {data, index} = load(); const rows = filterRows(data.rows, filters); return {rows, m: buildAreaModel(rows, index)}; };
const num = n => n.toLocaleString('en-US');

test('the default view labels only provinces with a total; every province has one', () => {
  const {m} = model({});
  assert.equal(m.areas.length, 77);
  assert.equal(labelPool(m.areas).length, 77);
  assert.ok(labelPool(m.areas).every(a => a.value > 0));
});

test('a search that leaves one listing leaves one label: no label item with a zero value', () => {
  const {data} = load();
  // One listing of a province's total, found by its own record id.
  const one = data.rows.find(r => r.total && r.point === 'source');
  const {rows, m} = model({search: one.id});
  assert.deepEqual(rows.map(r => r.id), [one.id]);
  const pool = labelPool(m.areas);
  assert.deepEqual(pool.map(a => [a.id, a.value]), [[one.province, 1]]);
  assert.ok(pool.every(a => a.value > 0), 'no zero on the map');
  // The other 76 provinces keep their ground (not covered by this reading) and stay in the model the table and panel read.
  assert.equal(m.areas.length, 77);
  assert.equal(m.areas.filter(a => a.state === 'no_data').length, 76);
  assert.equal(m.noDataCount, 76, 'the legend says how the others read');
});

test('the province the reader selected keeps its label at zero, said as zero or as not covered', () => {
  const {data} = load();
  const one = data.rows.find(r => r.total && r.province !== 'BKK');
  const {m} = model({search: one.id});
  const pool = labelPool(m.areas, {selected: 'BKK'});
  assert.deepEqual(pool.map(a => a.id).sort(), ['BKK', one.province].sort());
  assert.equal(labelFigure(m.byId.get('BKK'), num), '—', 'a province the reading does not cover is a dash, never 0');
  assert.equal(labelFigure(m.byId.get(one.province), num), '1');
  // A selected province whose only listing stands outside the total reads 0, a measured zero.
  const part = data.rows.find(r => !r.total);
  const {rows, m: p} = model({search: part.id});
  assert.deepEqual(rows.map(r => r.id), [part.id]);
  assert.equal(p.byId.get(part.province).state, 'measured_zero');
  assert.deepEqual(labelPool(p.areas), [], 'a total of 0 gets no label on its own');
  assert.deepEqual(labelPool(p.areas, {selected: part.province}).map(a => labelFigure(a, num)), ['0']);
  assert.deepEqual(labelPool(p.areas, {selected: 'XXX'}), [], 'an unknown selection adds no label');
});

test('no search, status, reason or group leaves a zero label', () => {
  const {data} = load();
  const filters = [{search: 'zzzz-nothing'}, {cohort: 'counted'}, {cohort: 'review'}, ...data.reasons.map(x => ({reason: x.id})), ...data.groups.map(g => ({group: g.id}))];
  for (const f of filters) assert.ok(labelPool(model(f).m.areas).every(a => a.value > 0), JSON.stringify(f));
  assert.equal(labelPool(model({cohort: 'counted'}).m.areas).length, 12, 'the twelve provinces with a listing that passes');
});

test('the page draws its labels from that pool, with the selected province', () => {
  const app = readText('js/app.js');
  // … and without the open province once its districts are drawn: two numbers never stand on one place.
  assert.match(app, /const pool = labelPool\(m\.areas, \{selected: state\.selectedArea\}\)\.filter\(a => !\(state\.level && a\.id === state\.selectedArea\)\);/);
  assert.match(app, /value: labelFigure\(a, num\)/);
});
