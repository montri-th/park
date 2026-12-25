/**
 * Park · size (release 0.2.0): what a listing's size is, how it is said, the page's own size classes, the sums of a view,
 * the circle of a stated size and the zoom from which a shape is larger than a pin.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readJSON} from './helpers.js';
import {filterRows, unknownUnder, hasPoint, verifiedPoint} from '../js/model.js';
import {SQM_PER_RAI, knownSqm, sizeSource, raiParts, sizeText, classRange, classOf, sizeClassId, UNKNOWN, sizeSummary, perPerson, perPersonText,
  circleRadius, circleRing, ringSqm, metresPerPixel, shapeZoom, SHAPE_MIN_ZOOM, SHAPE_MAX_ZOOM, hoursText} from '../js/size.js';

const config = readJSON('scripts/dataset.json');

test('a listing’s size: the official one where the register holds it with a confirmed unit, else a usable outline’s, else not known — never a zero', () => {
  const {data, raw, report} = load();
  const official = data.rows.filter(r => r.officialSqm != null), outline = data.rows.filter(r => r.officialSqm == null && r.grounds?.usable), unknown = data.rows.filter(r => r.sqm == null);
  assert.deepEqual([official.length, outline.length, official.length + outline.length], [report.counts.size.official, report.counts.size.fromOutlineOnly, report.counts.size.known]);
  assert.equal(official.length + outline.length + unknown.length, raw.meta.records);
  for (const r of data.rows) {
    assert.equal(r.sqm, knownSqm(r), r.id);
    if (r.sqm != null) assert.ok(Number.isFinite(r.sqm) && r.sqm > 0, `${r.id}: a known size is a positive number`);
    assert.equal(r.sizeClass, sizeClassId(r, data.sizeClasses), r.id);
    assert.equal(r.sizeClass === UNKNOWN, r.sqm == null, `${r.id}: a size that is not known has no class`);
    assert.equal(sizeSource(r), r.officialSqm != null ? 'official' : r.grounds?.usable ? 'outline' : '');
    if (r.officialSqm != null) assert.ok(r.sizeBasis?.th && r.sizeBasis?.en, `${r.id}: an official size says where it comes from`);
  }
  // An outline the register has not marked for use gives no size.
  assert.ok(data.rows.filter(r => r.grounds && !r.grounds.usable).every(r => r.grounds.sqm == null || r.sqm === r.officialSqm || r.sqm == null));
  assert.deepEqual(Object.fromEntries(raw.meta.size.bases.map(b => [b.id, b.rows])), report.counts.size.byBasis);
  assert.equal(knownSqm({}), null);
  assert.equal(knownSqm({officialSqm: 0, grounds: {usable: true, sqm: 50}}), 0, 'the builder never writes a zero: the page does not invent one either');
  assert.ok(data.rows.every(r => r.officialSqm !== 0));
  // The raw area text of the older base is not published.
  assert.ok(raw.meta.excludedFields.includes('raw_area_text') && !config.published.includes('raw_area_text') && config.published.includes('area_sqm'));
});

test('words for a size: ไร่-งาน-ตร.ว. in Thai, square metres and hectares in English; an official size to the ตร.ว., a measured one rounded', () => {
  assert.equal(SQM_PER_RAI, 1600);
  assert.deepEqual(raiParts(194952), {rai: 121, ngan: 3, wa: 38});
  assert.equal(sizeText(194952, {exact: true}), '121 ไร่ 3 งาน 38 ตร.ว.');
  assert.equal(sizeText(576000, {exact: true}), '360 ไร่');
  assert.equal(sizeText(2400, {exact: true}), '1 ไร่ 2 งาน');
  assert.equal(sizeText(20, {exact: true}), '5 ตร.ว.');
  assert.equal(sizeText(81.88, {exact: true}), '20.47 ตร.ว.');
  assert.equal(sizeText(34134649.79), '21,334 ไร่', 'a sum of many: whole ไร่');
  assert.equal(sizeText(3598), '2 ไร่ 1 งาน');
  assert.equal(sizeText(1000), '2 งาน 50 ตร.ว.');
  assert.equal(sizeText(576000, {lang: 'en'}), '57.6 ha');
  assert.equal(sizeText(5085, {lang: 'en'}), '5,085 sq m');
  assert.equal(sizeText(34134649.79, {lang: 'en'}), '3,413 ha');
  for (const v of [0, -5, NaN, null, undefined]) assert.equal(sizeText(v), '', `${v}: no size, no words`);
  assert.doesNotMatch(sizeText(576000), /ha|hectare/i, 'never hectares for a Thai reader');
});

test('size classes are this page’s own: pocket under 2 ไร่ · small 2–25 · mid-size 25–125 · large over 125; a boundary belongs to one class', () => {
  const {data, raw} = load();
  const classes = data.sizeClasses;
  assert.deepEqual(classes.map(c => c.id), ['pocket', 'neighbourhood', 'district', 'large']);
  assert.deepEqual(config.size.classes, raw.meta.size.classes);
  const of = rai => classOf(rai * SQM_PER_RAI, classes)?.id;
  assert.deepEqual([of(0.01), of(1.99), of(2), of(24.99), of(25), of(125), of(125.01), of(3508)], ['pocket', 'pocket', 'neighbourhood', 'neighbourhood', 'district', 'district', 'large', 'large']);
  assert.equal(classOf(null, classes), null);
  assert.equal(classOf(0, classes), null, 'no class for a size that is not known');
  assert.deepEqual(classes.map(c => classRange(c, classes)), ['ไม่ถึง 2 ไร่', '2–25 ไร่', '25–125 ไร่', 'เกิน 125 ไร่']);
  assert.deepEqual(classes.map(c => classRange(c, classes, 'en')), ['under 0.32 ha', '0.32–4 ha', '4–20 ha', 'over 20 ha']);
  for (const c of classes) { assert.ok(c.th && c.en); assert.doesNotMatch(`${c.th} ${c.en}`, /ระดับ|เกรด|ดีมาก|grade|tier|class [A-D]/i, 'a class is a size, never a grade'); }
});

test('sums: a listing once, only where its size is known — a lower bound said with both counts; the classes add up; the largest by name', () => {
  const {data, raw} = load();
  const classes = data.sizeClasses, all = sizeSummary(data.rows, classes);
  assert.equal(all.total, raw.meta.inTotals, 'what an area total adds');
  assert.equal(all.known + all.unknown, all.total);
  assert.equal(all.official + all.outline, all.known);
  const added = data.rows.filter(r => r.total && r.sqm != null);
  assert.equal(all.known, added.length);
  assert.ok(Math.abs(all.sqm - added.reduce((s, r) => s + r.sqm, 0)) < 1e-6);
  assert.equal(all.byClass.reduce((s, c) => s + c.count, 0), all.known, 'every listing of known size stands in one class');
  assert.ok(Math.abs(all.byClass.reduce((s, c) => s + c.sqm, 0) - all.sqm) < 1e-6);
  // A part of another park is never added: its ground is its parent's.
  const parts = data.rows.filter(r => !r.total && r.sqm != null);
  assert.equal(sizeSummary(parts, classes).total, 0);
  assert.equal(sizeSummary(parts, classes).sqm, 0);
  // The largest, in order, by name.
  assert.equal(all.largest.length, 5);
  for (let i = 1; i < all.largest.length; i++) assert.ok(all.largest[i - 1].sqm >= all.largest[i].sqm);
  assert.equal(all.largest[0].sqm, Math.max(...added.map(r => r.sqm)));
  // An area with a few parks is read all the same, and one with none says nothing instead of a zero.
  const one = sizeSummary(added.slice(0, 1), classes);
  assert.deepEqual([one.total, one.known, one.unknown], [1, 1, 0]);
  assert.deepEqual([sizeSummary([], classes).total, sizeSummary([], classes).known], [0, 0]);
  // This release's fixture.
  assert.deepEqual([all.total, all.known, all.official, all.outline, sizeText(all.sqm)], [2602, 773, 617, 156, '21,334 ไร่']);
  const bkk = sizeSummary(data.rows.filter(r => r.province === 'BKK'), classes);
  assert.deepEqual([bkk.total, bkk.known, sizeText(bkk.sqm)], [639, 631, '5,746 ไร่']);
});

test('the size filter shows a class; what it leaves out because the size is not known is counted, never silently dropped', () => {
  const {data} = load();
  const large = filterRows(data.rows, {size: 'large'});
  assert.ok(large.length > 0 && large.every(r => r.sizeClass === 'large'));
  const u = unknownUnder(data.rows, {size: 'large'});
  assert.equal(u.size, data.rows.filter(r => r.sizeClass === UNKNOWN).length, 'every listing of unknown size is named by its number');
  assert.equal(u.has, 0);
  assert.equal(filterRows(data.rows, {size: UNKNOWN}).length, u.size, 'and one press away');
  assert.equal(unknownUnder(data.rows, {size: UNKNOWN}).size, 0, 'looking at the unknown ones hides none');
  assert.deepEqual(unknownUnder(data.rows, {}), {size: 0, has: 0});
  // Within a province the number is the province's.
  const bkk = unknownUnder(data.rows, {size: 'pocket', province: 'BKK'});
  assert.equal(bkk.size, data.rows.filter(r => r.province === 'BKK' && r.sizeClass === UNKNOWN).length);
  const sum = ['pocket', 'neighbourhood', 'district', 'large', UNKNOWN].reduce((s, id) => s + filterRows(data.rows, {size: id}).length, 0);
  assert.equal(sum, data.rows.length, 'the classes and “not known” hold every listing once');
});

test('ground per person: known size ÷ registered people; nothing without people or without a size; the digits that still say something', () => {
  assert.equal(perPerson(9193985.79, 5393293).toFixed(4), '1.7047');
  for (const [sqm, people] of [[1000, 0], [1000, null], [1000, NaN], [0, 100], [null, 100], [-5, 100]]) assert.equal(perPerson(sqm, people), null, `${sqm} / ${people}`);
  assert.equal(perPersonText(1.7047), '1.7');
  assert.equal(perPersonText(20.6792), '20.7');
  assert.equal(perPersonText(0.5201), '0.52');
  assert.equal(perPersonText(0.0873), '0.09');
  assert.equal(perPersonText(0.004), 'ไม่ถึง 0.01');
  assert.equal(perPersonText(0.004, 'en'), 'under 0.01');
  assert.equal(perPersonText(0), '');
});

test('the circle of a stated size has exactly that area, and nothing else of the park', () => {
  for (const [sqm, lat] of [[20, 13.7], [2400, 13.75], [194952, 18.8], [800000, 7.0]]) {
    const ring = circleRing(100.5, lat, sqm);
    assert.equal(ring.length, 65);
    assert.deepEqual(ring[0], ring.at(-1), 'a closed ring');
    assert.ok(Math.abs(ringSqm(ring) - sqm) / sqm < 0.001, `${sqm} sq m: the drawn figure measures ${ringSqm(ring).toFixed(2)}`);
    // Round its point: every vertex at one distance, a little outside the true circle (a polygon of the same area).
    const kx = 111320 * Math.cos((lat * Math.PI) / 180), ky = 110574;
    const d = ring.slice(0, -1).map(([x, y]) => Math.hypot((x - 100.5) * kx, (y - lat) * ky));
    assert.ok(Math.max(...d) - Math.min(...d) < 0.01 * circleRadius(sqm) + 0.01);
    assert.ok(d[0] >= circleRadius(sqm) && d[0] < circleRadius(sqm) * 1.002);
  }
  assert.ok(Math.abs(circleRadius(Math.PI * 100) - 10) < 1e-9);
  for (const bad of [[NaN, 13, 100], [100, NaN, 100], [100, 13, 0], [100, 13, -4], [100, 13, null]]) assert.deepEqual(circleRing(...bad), [], 'no point or no size: no circle');
  assert.equal(ringSqm([[0, 0], [1, 1]]), 0);
});

test('a shape stands for its park from the whole zoom where it is larger than the pin: never before zoom 11, a larger ground earlier, a tiny one never', () => {
  const pin = () => 13;
  assert.equal(SHAPE_MIN_ZOOM, 11);
  assert.equal(shapeZoom(576000, 13.73, pin), SHAPE_MIN_ZOOM, 'a 360-ไร่ park from the first zoom shapes are drawn at');
  const zooms = [800000, 194952, 20000, 2400, 400, 20].map(sqm => shapeZoom(sqm, 13.73, pin));
  for (let i = 1; i < zooms.length; i++) assert.ok(zooms[i] >= zooms[i - 1], `a smaller ground no earlier: ${zooms}`);
  assert.ok(zooms.every(z => z === Infinity || (Number.isInteger(z) && z >= SHAPE_MIN_ZOOM && z <= SHAPE_MAX_ZOOM)));
  // At that zoom the shape is wider than the pin, and one zoom earlier it is not (above the first zoom).
  for (const sqm of [20000, 2400, 400]) {
    const z = shapeZoom(sqm, 13.73, pin), width = zoom => (2 * circleRadius(sqm)) / metresPerPixel(zoom, 13.73);
    assert.ok(width(z) > 13 && width(z - 1) <= 13, `${sqm}: ${width(z - 1).toFixed(1)} → ${width(z).toFixed(1)} px at zoom ${z}`);
  }
  assert.equal(shapeZoom(0, 13.7, pin), Infinity);
  assert.equal(shapeZoom(null, 13.7, pin), Infinity);
  assert.equal(shapeZoom(0.5, 13.7, () => 40), Infinity, 'a ground that stays smaller than its pin keeps the pin');
});

test('opening hours as the map writes them: put in words only for the forms that have one reading', () => {
  assert.deepEqual(hoursText('24/7'), {text: 'เปิดตลอด 24 ชั่วโมง', plain: true});
  assert.deepEqual(hoursText('Mo-Su 04:30-22:00'), {text: 'ทุกวัน 04:30–22:00', plain: true});
  assert.deepEqual(hoursText('05:00-21:00', 'en'), {text: 'Daily 05:00–21:00', plain: true});
  assert.deepEqual(hoursText('Mo-Fr 05:00-09:00,16:00-20:00'), {text: 'จันทร์–ศุกร์ 05:00–09:00 และ 16:00–20:00', plain: true});
  assert.deepEqual(hoursText('sunrise-sunset', 'en'), {text: 'Sunrise to sunset', plain: true});
  assert.equal(hoursText('Mo-Fr 05:00-21:00; Sa,Su 06:00-20:00').plain, false, 'a mix of rules is shown as the map writes it');
  assert.equal(hoursText('5:00-21:00').text, 'ทุกวัน 05:00–21:00');
  assert.equal(hoursText('25:00-26:00').plain, false);
  assert.deepEqual(hoursText(''), {text: '', plain: true});
  // Every value of this release is either put in words or kept as written — never dropped.
  const {data} = load();
  for (const r of data.rows.filter(x => x.grounds?.usable && x.grounds.hours)) assert.ok(hoursText(r.grounds.hours).text, r.id);
  assert.ok(data.rows.filter(r => hasPoint(r) && !verifiedPoint(r)).length > 0);
});
