import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.js';
import {summarizeAreaInsight, filterAreaRows} from '../js/area-insight.js';
import {levelWords, areaLabel, areaWord, summarizeAreas, byCount, recordBounds, areaLocator} from '../js/areas.js';
import {filterRows, summarize} from '../js/model.js';
import {buildAreaModel, FILL_MAX_ZOOM, AREA_MIN_ZOOM} from '../js/map-layers.js';
import {buildOverview, buildAreaProfile, buildParkDetail, rankAreas, listOrder, orderRows} from '../js/profile-model.js';
import {COUNT_SCALE} from '../js/scales.js';

/** A row as the model gives it, for hand-made cases (`total`: an area total adds it). */
const row = (province, i, {cohort = 'review', total = true} = {}) => ({id: `t-${province}-${i}`, name: `สวนทดสอบ ${i}`, area: province, province, cohort, total, group: 0, latitude: null, longitude: null});

test('first finding (snapshot fixture): the province with the most listings, its share of the area totals, and the next province', () => {
  const {data, index} = load();
  const all = filterRows(data.rows);
  const a = summarizeAreaInsight(all, index);
  assert.equal(a.metric, 'count');
  assert.deepEqual(a.areas.map(x => [x.id, x.name, x.value]), [['BKK', 'กรุงเทพมหานคร', 639]]);
  assert.deepEqual([a.value, a.total, a.listed, Math.round(a.share)], [639, 2602, 2722, 25], 'the share is of the area totals of the selection, numerator and denominator stated');
  assert.equal(a.areaCount, 77, 'every province holds a listing');
  assert.deepEqual([a.next.id, a.next.value, a.next.tied.length], ['NMA', 90, 1]);
  assert.equal(a.single, null);
  assert.equal(a.spread, null);
  assert.equal(filterAreaRows(all, new Set(a.areaIds)).filter(r => r.total).length, a.count);
  // The same reading over the listings that pass the count rule: its own total, never mixed with the rest.
  const counted = filterRows(data.rows, {cohort: 'counted'});
  const c = summarizeAreaInsight(counted, index);
  assert.deepEqual(c.areas.map(x => [x.id, x.value]), [['BKK', 595]]);
  assert.deepEqual([c.value, c.total, Math.round(c.share), c.areaCount], [595, 607, 98, 12]);
  assert.deepEqual([c.next.id, c.next.value], ['NWT', 2]);
});

test('the focus never cuts through a tie; one province alone is its count, not a share of itself; equal leaders are “spread”', () => {
  const {index} = load();
  const rows = (...spec) => spec.flatMap(([p, n]) => Array.from({length: n}, (_, i) => row(p, i)));
  assert.deepEqual(summarizeAreaInsight(rows(['BKK', 4], ['CMI', 2], ['PKT', 1]), index).areaIds, ['BKK']);
  // Two provinces lead with the same count: no single leader — the finding says the listings are spread.
  const tie = summarizeAreaInsight(rows(['BKK', 3], ['CMI', 3], ['PKT', 1]), index);
  assert.deepEqual(tie.areas, []);
  assert.deepEqual(tie.spread, {areas: 2, value: 3});
  assert.equal(tie.next, null);
  // One province alone.
  const one = summarizeAreaInsight(rows(['CMI', 5]), index);
  assert.deepEqual(one.areas, []);
  assert.deepEqual(one.single, {id: 'CMI', name: 'เชียงใหม่', value: 5});
  assert.equal(one.spread, null);
  // The next finding names every province tied at the next value.
  const next = summarizeAreaInsight(rows(['BKK', 5], ['CMI', 2], ['PKT', 2], ['KKN', 1]), index);
  assert.deepEqual([next.next.value, next.next.tied.map(x => x.id).sort()], [2, ['CMI', 'PKT']]);
  const none = summarizeAreaInsight([], index);
  assert.deepEqual([none.areas.length, none.share, none.total, none.single, none.spread], [0, 0, 0, null, null]);
});

test('a listing an area total does not add never moves the finding: it is listed, not counted', () => {
  const {index} = load();
  const base = [...Array.from({length: 3}, (_, i) => row('BKK', i)), ...Array.from({length: 2}, (_, i) => row('CMI', i))];
  const parts = Array.from({length: 5}, (_, i) => row('CMI', 10 + i, {total: false}));
  const a = summarizeAreaInsight([...base, ...parts], index);
  assert.deepEqual(a.areaIds, ['BKK'], 'five parts listed in Chiang Mai do not make it the leading province');
  assert.deepEqual([a.value, a.total, a.listed], [3, 5, 10]);
  const only = summarizeAreaInsight(parts, index);
  assert.deepEqual([only.areas.length, only.total, only.listed, only.single, only.spread], [0, 0, 5, null, null], 'a selection of parts alone has no total');
});

test('the finding follows the filters: a status, a group, a province, a search', () => {
  const {data, index} = load();
  const campus = summarizeAreaInsight(filterRows(data.rows, {group: 'campus', cohort: 'counted'}), index);
  assert.deepEqual([campus.single?.id, campus.single?.value], ['BKK', 15], 'the university gardens that pass the rule are all in Bangkok');
  const cbi = summarizeAreaInsight(filterRows(data.rows, {province: 'CBI'}), index);
  assert.deepEqual([cbi.single?.id, cbi.single?.value], ['CBI', 61]);
  const nothing = summarizeAreaInsight(filterRows(data.rows, {search: 'zzzz-not-a-park'}), index);
  assert.equal(nothing.total, 0);
});

test('province model: EVID-05 — a province without a listing of the reading is no data (not covered yet), never a zero', () => {
  const {data, index} = load();
  const all = buildAreaModel(filterRows(data.rows), index);
  assert.equal(all.areas.length, 77);
  assert.deepEqual([all.zeroCount, all.noDataCount], [0, 0], 'every province holds a listing its total adds');
  assert.equal(all.areas.filter(a => a.state === 'measured').length, 77);
  assert.equal(all.ramp.scaleId, COUNT_SCALE.scaleId);
  assert.deepEqual([all.ramp.min, all.ramp.max, all.ramp.steps], [4, 639, 41]);
  assert.equal(all.byId.get('BKK').fill, COUNT_SCALE.lut[40], 'Bangkok (the maximum) closes the ramp on sample 40');
  assert.equal(all.unit, 'รายการ');
  // Under the status “passes the count rule”: twelve provinces measured, the other 65 not covered yet (the hatch).
  const counted = buildAreaModel(filterRows(data.rows, {cohort: 'counted'}), index);
  assert.deepEqual([counted.zeroCount, counted.noDataCount, counted.areas.filter(a => a.state === 'measured').length], [0, 65, 12]);
  assert.deepEqual([counted.ramp.min, counted.ramp.max], [1, 595]);
  for (const a of counted.areas) {
    if (a.value > 0) { assert.equal(a.state, 'measured'); assert.match(a.fill, /^#[0-9A-F]{6}$/i); }
    else { assert.equal(a.state, 'no_data'); assert.equal(a.fill, null, `${a.id}: no ramp colour without a listing`); }
  }
  // Nothing selected: every frame is no data.
  assert.ok(buildAreaModel([], index).areas.every(a => a.state === 'no_data'));
  assert.ok(FILL_MAX_ZOOM > AREA_MIN_ZOOM);
});

test('profiles: a province’s total, rank and share among the provinces of the reading; how many pass; what the other status holds there', () => {
  const {data, index} = load();
  const all = filterRows(data.rows), counted = filterRows(data.rows, {cohort: 'counted'}), review = filterRows(data.rows, {cohort: 'review'});
  const o = buildOverview(all, index, {groups: data.groups, reasons: data.reasons});
  assert.deepEqual([o.listed, o.count, o.extra, o.counted, o.review, o.points, o.verified, o.unverified, o.provinces], [2722, 2602, 120, 607, 2115, 1919, 733, 1186, 77]);
  assert.deepEqual(o.ranking.slice(0, 2).map(a => [a.id, a.value]), [['BKK', 639], ['NMA', 90]]);
  assert.equal(o.ranking.length, 77);
  assert.deepEqual(rankAreas(all, index).map(a => a.id), o.ranking.map(a => a.id));
  const bkk = buildAreaProfile(all, 'BKK', index, data.groups, {reasons: data.reasons});
  assert.deepEqual([bkk.listed, bkk.count, bkk.extra, bkk.counted, bkk.rank, bkk.rankOf, Math.round(bkk.share), bkk.coverageState, bkk.points, bkk.verified], [643, 639, 4, 595, 1, 77, 25, 'measured', 587, 587]);
  assert.deepEqual([bkk.scopeCount, bkk.scopeListed], [2602, 2722]);
  assert.equal(bkk.byGroup.reduce((s, g) => s + g.count, 0), 643, 'the type bars list every listing of the province');
  assert.equal(bkk.reasons.reduce((s, x) => s + x.count, 0), 643 - 595);
  assert.deepEqual(bkk.rows.map(r => r.id), orderRows(all.filter(r => r.province === 'BKK')).map(r => r.id));
  // Under one status: what the other status holds in the province, beside the reading and never added to it.
  const passBkk = buildAreaProfile(counted, 'BKK', index, data.groups, {reasons: data.reasons, otherRows: review});
  assert.deepEqual([passBkk.count, passBkk.rank, passBkk.rankOf, Math.round(passBkk.share), passBkk.elsewhere], [595, 1, 12, 98, 48]);
  // A province without a listing that passes: not covered yet under that status, with the other listings named.
  const cri = buildAreaProfile(counted, 'CRI', index, data.groups, {reasons: data.reasons, otherRows: review});
  assert.deepEqual([cri.count, cri.listed, cri.rank, cri.coverageState], [0, 0, null, 'no_data']);
  assert.ok(cri.elsewhere > 0);
  assert.equal(cri.scopeCount, 607);
  assert.equal(buildAreaProfile(all, 'nowhere', index, data.groups), null);
  // A listing's detail keeps the row as the model gives it, with the listings the register ties to it.
  const parent = data.rows.find(r => r.related).related;
  const d = buildParkDetail(parent, {scopeRows: all, index, groups: data.groups, allRows: data.rows});
  assert.equal(d.row, parent);
  assert.equal(d.area.id, parent.province);
  assert.equal(d.group.id, parent.groupId);
  assert.ok(d.parts.length >= 1 && d.parts.every(r => r.related === parent && !r.total));
  assert.equal(d.sameArea.count, summarize(all.filter(r => r.province === parent.province)).listed - 1);
  assert.deepEqual(buildParkDetail(all.find(r => !r.related && r.total), {scopeRows: all, index, groups: data.groups, allRows: data.rows}).parts.filter(r => r.related === null), []);
  assert.equal(buildParkDetail(null, {scopeRows: all, index, groups: data.groups}), null);
});

test('lists: listings that pass first, then the reference points the register selected, then any point, then group and name', () => {
  const a = {id: 'a', cohort: 'review', group: 0, name: 'ก', latitude: 13.7, longitude: 100.5, point: 'reference'};
  const b = {id: 'b', cohort: 'counted', group: 1, name: 'ข', latitude: null, longitude: null, point: ''};
  const c = {id: 'c', cohort: 'counted', group: 0, name: 'ค', latitude: 13.7, longitude: 100.5, point: 'source'};
  const d = {id: 'd', cohort: 'counted', group: 0, name: 'ก', latitude: null, longitude: null, point: ''};
  const e = {id: 'e', cohort: 'review', group: 0, name: 'ก', latitude: 13.7, longitude: 100.5, point: 'source'};
  const f = {id: 'f', cohort: 'counted', group: 3, name: 'ฮ', latitude: 13.7, longitude: 100.5, point: 'reference'};
  assert.deepEqual([a, b, c, d, e, f].sort(listOrder).map(r => r.id), ['f', 'c', 'd', 'b', 'a', 'e']);
  // A part stands right under the listing it is tied to when both are in the list; alone it keeps its own place.
  const part = {id: 'p', cohort: 'review', group: 0, name: 'ก', latitude: null, longitude: null, point: '', related: b};
  assert.deepEqual(orderRows([a, part, b, c]).map(r => r.id), ['c', 'b', 'p', 'a']);
  assert.deepEqual(orderRows([a, part, c]).map(r => r.id), ['c', 'a', 'p']);
  const input = [a, part, b];
  orderRows(input);
  assert.deepEqual(input.map(r => r.id), ['a', 'p', 'b'], 'the input is not reordered');
});

test('areas: the province is the one level; words, summaries, bounds and the display locator', () => {
  const {data, index} = load({frames: true});
  assert.deepEqual(levelWords(), {area: 'จังหวัด'});
  assert.equal(areaWord('BKK'), '');
  assert.equal(areaWord('CMI'), 'จังหวัด');
  assert.equal(areaLabel(index.byId.get('BKK')), 'กรุงเทพมหานคร');
  assert.equal(areaLabel(index.byId.get('CMI')), 'จังหวัดเชียงใหม่');
  assert.equal(index.areas.length, 77);
  const all = filterRows(data.rows);
  const s = summarizeAreas(all, index, {includeEmpty: true});
  assert.equal(s.length, 77);
  assert.equal(s.reduce((n, a) => n + a.listed, 0), all.length, 'every listing is in exactly one province');
  for (const a of s) { assert.equal(a.counted + a.review, a.listed); assert.equal(a.count + a.extra, a.listed); assert.ok(a.verified <= a.points && a.points <= a.listed); }
  assert.deepEqual([...s].sort(byCount).slice(0, 1).map(a => a.count), [Math.max(...s.map(a => a.count))]);
  const b = recordBounds(index.byId.get('BKK'));
  assert.ok(b[0][0] < 100.5 && b[1][0] > 100.5 && b[0][1] < 13.75 && b[1][1] > 13.75);
  const locate = areaLocator(index);
  assert.equal(locate([100.5018, 13.7563]), 'BKK');
  assert.equal(locate([98.9853, 18.7883]), 'CMI');
  assert.equal(locate([90, 0]), '');
});
