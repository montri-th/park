import test from 'node:test';
import assert from 'node:assert/strict';
import {rankLabelCandidates, shortName, labelParts, centreCandidates, placeLabels, LABEL_MIN_ZOOM, LABEL_MAX} from '../js/labels.js';

// The family's map labels: names near the middle of the view, short (icons before words), never covering the chrome or
// each other. Here a listing with the reference point the register selected reads first, then one that passes the count rule.
test('labels: selected reference points first, then listings that pass, then nearness to the centre; stable', () => {
  const c = [{row: {id: 'b', cohort: 'review', point: 'source'}, d: 0.1}, {row: {id: 'a', cohort: 'counted', point: 'source'}, d: 0.9}, {row: {id: 'c', cohort: 'review', point: 'source'}, d: 0.05},
    {row: {id: 'd', cohort: 'counted', point: 'source'}, d: 0.2}, {row: {id: 'e', cohort: 'review', point: 'reference'}, d: 0.8}, {row: {id: 'f', cohort: 'counted', point: 'reference'}, d: 0.95}];
  assert.deepEqual(rankLabelCandidates(c).map(x => x.row.id), ['f', 'e', 'd', 'a', 'c', 'b']);
  assert.ok(LABEL_MIN_ZOOM >= 12 && LABEL_MAX.phone < LABEL_MAX.desktop);
});

test('short names: the type word in front is shortened; a name that is only its type word stays whole', () => {
  assert.equal(shortName({name: 'สวนสาธารณะหนองประจักษ์'}), 'สวนหนองประจักษ์');
  assert.equal(shortName({name: 'สวนสุขภาพเฉลิมพระเกียรติ'}), 'สวนเฉลิมพระเกียรติ');
  assert.equal(shortName({name: 'สวนลุมพินี'}), 'สวนลุมพินี', 'other names read as written');
  assert.equal(shortName({name: 'สวนสาธารณะ'}), 'สวนสาธารณะ', 'never shorter than its own type word');
  assert.equal(shortName({name: 'One Bangkok Park'}), 'One Bangkok Park');
});

test('label text: one short name and nothing else (no size, no figure)', () => {
  assert.deepEqual(labelParts({name: 'สวนสาธารณะหนองประจักษ์'}), {name: 'สวนหนองประจักษ์'});
  assert.deepEqual(Object.keys(labelParts({name: 'สวนลุมพินี', cohort: 'counted'})), ['name']);
});

test('candidates come from the central ellipse only; placement avoids blockers and other labels and respects the cap', () => {
  const rows = Array.from({length: 30}, (_, i) => ({id: `p${i}`, longitude: i, latitude: 0, cohort: i % 2 ? 'review' : 'counted'}));
  const box = {left: 0, right: 1000, top: 0, bottom: 600};
  const project = ([x]) => ({x: 100 + x * 30, y: 300});
  const cands = centreCandidates(rows, project, box, {skip: 'p3'});
  assert.ok(cands.every(c => Math.abs(c.x - 500) <= 360) && !cands.some(c => c.row.id === 'p3'));
  assert.deepEqual(centreCandidates([{id: 'x', longitude: null, latitude: null}], project, box), [], 'a record without a point has no label');
  const blockers = [{left: 380, right: 520, top: 0, bottom: 600}];
  const placed = placeLabels(rankLabelCandidates(cands), () => ({w: 80, h: 20}), () => 5, box, {max: 4, blockers});
  assert.ok(placed.length <= 4);
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  for (const p of placed) assert.ok(!blockers.some(b => overlaps(p.box, b)), 'never on the chrome');
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) assert.ok(!overlaps(placed[i].box, placed[j].box), 'never on another label');
});

test('the real register: every listing with a point has a label name, never longer than its own name', async () => {
  const {load} = await import('./helpers.js');
  const {data} = load();
  const placed = data.rows.filter(r => Number.isFinite(r.latitude));
  assert.ok(placed.length >= 1);
  for (const r of placed) { const n = labelParts(r).name; assert.ok(n && n.length <= r.name.length, r.id); }
});
