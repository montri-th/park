/**
 * Park · grounds (release 0.2.0): a park is tied to its own grounds — the OpenStreetMap outline the register matched and
 * marks for use, else a circle of the size its source states, else its pin — and the parks on the map that the register
 * does not list are a layer of their own, never counted with it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, load, readJSON, readText, sha256} from './helpers.js';
import {hasPoint, verifiedPoint, summarize, filterRows, unknownUnder} from '../js/model.js';
import {onTheMap, hasThing} from '../js/offer.js';
import {GROUNDS_SCHEMA, GROUNDS_BASE, decodeGrounds, createGroundsStore, shapeKind, shapeZoomOf, groundsCollection, circleCollection, mapParkCollection, shapeFrame, provincesInView, mapParksIn} from '../js/grounds.js';
import {GROUND_LAYERS, CIRCLE_DASH} from '../js/grounds-layers.js';
import {ringSqm, sizeSummary, SHAPE_MIN_ZOOM} from '../js/size.js';

const config = readJSON('scripts/dataset.json');
const files = () => readdirSync(join(ROOT, 'data/grounds')).filter(f => f.endsWith('.json')).sort();
const docOf = code => JSON.parse(readFileSync(join(ROOT, 'data/grounds', `${code}.json`), 'utf8'));
let all = null;
/** Every province file, decoded as the page does. */
function grounds() {
  if (!all) {
    const {data, raw} = load();
    all = new Map(files().map(f => { const code = f.replace('.json', ''); return [code, decodeGrounds(docOf(code), code, {kinds: raw.meta.mapParks.kinds, things: data.things})]; }));
  }
  return all;
}
const storeOf = () => ({of: row => (row?.grounds?.usable ? grounds().get(row.province)?.parks.get(row.id) || null : null), get: code => grounds().get(code) || null, codes: () => [...grounds().keys()]});
const shapeSqm = shape => shape.reduce((s, polygon) => s + ringSqm(polygon[0]) - polygon.slice(1).reduce((h, hole) => h + ringSqm(hole), 0), 0);

test('grounds files: one per province, their own schema, and “© OpenStreetMap contributors” with the ODbL note in every one', () => {
  const {raw, report} = load();
  const provinces = new Set(raw.provinces.map(p => p.id));
  assert.deepEqual([files().length, report.groundsFiles.files], [77, 77]);
  let bytes = 0;
  for (const f of files()) {
    const code = f.replace('.json', ''), text = readFileSync(join(ROOT, 'data/grounds', f), 'utf8'), doc = JSON.parse(text);
    bytes += Buffer.byteLength(text);
    assert.ok(provinces.has(code), `${f}: a province of the frames`);
    assert.equal(doc.schema, GROUNDS_SCHEMA);
    assert.equal(doc.province, code);
    assert.equal(doc.credit, '© OpenStreetMap contributors', `${f}: the credit`);
    assert.match(doc.license, /ODbL/, `${f}: the licence`);
    assert.equal(doc.licenseUrl, 'https://www.openstreetmap.org/copyright');
    assert.equal(doc.extract, raw.meta.grounds.extract, `${f}: the day of the map data`);
    assert.deepEqual(Object.keys(doc).sort(), ['credit', 'extract', 'license', 'licenseUrl', 'map', 'parks', 'province', 'schema', 'source'], `${f}: nothing else`);
    assert.deepEqual(Object.keys(doc.map).sort(), ['hours', 'inside', 'kind', 'm2', 'name', 'nameEn', 'osm', 'rings', 'sub'], `${f}: no raw tag, no contributor, no note`);
    assert.doesNotMatch(text, /"(user|uid|changeset|timestamp|tags|phone|contact|email|website|addr[:_a-z]*)"\s*:/, `${f}: no raw OpenStreetMap working field`);
  }
  assert.equal(bytes, report.groundsFiles.bytes);
  assert.ok(bytes < 6 * 1024 * 1024 && files().length <= 160, 'inside the budget of the release: 160 files, 6 MB');
  assert.equal(GROUNDS_BASE, 'data/grounds/');
  // A file of another shape, or one without its licence note, is refused.
  const doc = docOf('BKK');
  assert.throws(() => decodeGrounds({...doc, schema: 'x'}, 'BKK'), /Invalid grounds file/);
  assert.throws(() => decodeGrounds(doc, 'CMI'), /Invalid grounds file/);
  assert.throws(() => decodeGrounds({...doc, credit: ''}, 'BKK'), /licence/);
  // The builder is the only writer, and no raw map file is in the tree.
  assert.match(readText('scripts/build-data.py'), /--grounds/);
  for (const pattern of ['*.osm', '*.osm.pbf', '*.jsonl']) assert.ok(readText('.gitignore').split('\n').includes(pattern), `.gitignore keeps ${pattern} out: raw map working files are never committed`);
});

test('every listing with usable grounds has its outline in its province’s file, and the outline measures what the register states', () => {
  const {data, raw, report} = load();
  const usable = data.rows.filter(r => r.grounds?.usable), review = data.rows.filter(r => r.grounds && !r.grounds.usable);
  assert.deepEqual([usable.length, review.length], [raw.meta.grounds.usable, raw.meta.grounds.review]);
  assert.deepEqual([usable.length, review.length, report.counts.grounds.provinces], [254, 132, new Set(usable.map(r => r.province)).size]);
  let inFiles = 0;
  for (const [code, g] of grounds()) {
    inFiles += g.parks.size;
    for (const [id, p] of g.parks) {
      const row = data.rows.find(r => r.id === id);
      assert.ok(row?.grounds?.usable && row.province === code, `${id}: a listing of ${code} whose outline the register marks for use`);
      assert.equal(p.osm, row.grounds.osm);
      assert.match(p.osm, /^[wr]\d+$/);
      const measured = shapeSqm(p.shape), stated = row.grounds.sqm;
      assert.ok(Math.abs(measured - stated) <= Math.max(config.grounds.areaTolerance.sqm, config.grounds.areaTolerance.share * stated), `${id}: ${measured.toFixed(0)} vs ${stated}`);
      for (const polygon of p.shape) for (const ring of polygon) { assert.ok(ring.length >= 4); assert.deepEqual(ring[0], ring.at(-1), `${id}: closed rings`); }
      assert.ok(p.box[0] <= p.box[2] && p.box[1] <= p.box[3]);
    }
  }
  assert.equal(inFiles, usable.length, 'every usable outline, and no other');
  assert.equal(new Set(usable.map(r => r.grounds.osm)).size, usable.length, 'one outline, one listing');
  // An outline under the register's review is named on the listing and has no ring anywhere.
  for (const r of review) { assert.ok(r.grounds.cls?.th, `${r.id}: says why it waits`); assert.equal(storeOf().of(r), null); }
  // The match rule is the register's own words.
  assert.deepEqual(raw.meta.grounds.classes.map(c => [c.id, c.use, c.rows]), [['own', true, 177], ['near', true, 34], ['name', true, 43], ['check', false, 45], ['other', false, 83], ['shared', false, 4]]);
  for (const r of usable) assert.ok(r.grounds.cls.use && r.grounds.cls.th.length > 20 && r.grounds.cls.en.length > 20, r.id);
  assert.equal(report.checks.outlinesMeasureWhatTheTabStates, true);
  assert.equal(report.checks.methodWordsEqualTheConfig, true);
});

test('what a listing is drawn with: its grounds; else a circle of its official size round a point the register selected; else its pin — never a circle round a position nobody verified', () => {
  const {data, report} = load();
  const kinds = {grounds: 0, circle: 0, point: 0, none: 0, sizeNoPoint: 0};
  for (const r of data.rows) {
    const k = shapeKind(r);
    if (k === 'grounds') { kinds.grounds++; assert.ok(r.grounds.usable); }
    else if (k === 'circle') {
      kinds.circle++;
      assert.ok(Number.isFinite(r.officialSqm) && hasPoint(r) && verifiedPoint(r), `${r.id}: an official size and a selected point`);
      assert.ok(!r.grounds?.usable);
    } else {
      assert.equal(k, '');
      if (Number.isFinite(r.officialSqm)) { kinds.sizeNoPoint++; assert.ok(!(hasPoint(r) && verifiedPoint(r)), `${r.id}: a size without a selected point is said in words only`); }
      if (hasPoint(r)) kinds.point++; else kinds.none++;
    }
  }
  const d = report.counts.drawn;
  assert.deepEqual([kinds.grounds, kinds.circle, kinds.sizeNoPoint], [d.grounds, d.circle, d.sizeWithoutSelectedPoint]);
  assert.equal(kinds.grounds + kinds.circle + kinds.point + kinds.none, data.rows.length);
  assert.equal(shapeKind({officialSqm: 800, point: 'source', longitude: 100, latitude: 13}), '', 'a position nobody verified carries no circle');
  assert.equal(shapeKind({officialSqm: 800, point: 'official', longitude: 100, latitude: 13}), 'circle');
  assert.equal(shapeKind({officialSqm: 800, point: 'official', longitude: null, latitude: null}), '');
  assert.equal(shapeKind({grounds: {usable: false, sqm: 900}, point: 'reference', longitude: 100, latitude: 13}), '', 'an outline under review draws nothing');
  assert.equal(shapeKind(null), '');
  // The zoom a shape shows from.
  for (const r of data.rows) { const z = shapeZoomOf(r); assert.ok(shapeKind(r) ? z === Infinity || z >= SHAPE_MIN_ZOOM : z === Infinity, r.id); }
});

test('GeoJSON for the map: grounds only once their file is read, circles of exactly the stated size, and the parks on the map as their own set', () => {
  const {data} = load();
  const store = storeOf(), bkk = data.rows.filter(r => r.province === 'BKK');
  const g = groundsCollection(bkk, store);
  assert.equal(g.features.length, bkk.filter(r => r.grounds?.usable).length);
  for (const f of g.features) { assert.equal(f.geometry.type, 'MultiPolygon'); assert.deepEqual(Object.keys(f.properties), ['k', 's', 'z']); assert.equal(f.bbox.length, 4); }
  // A province whose file is not in yet: no feature, and the pin stays.
  const empty = {of: () => null, get: () => null, codes: () => []};
  assert.equal(groundsCollection(bkk, empty).features.length, 0);
  const c = circleCollection(bkk);
  assert.equal(c.features.length, bkk.filter(r => shapeKind(r) === 'circle').length);
  for (const f of c.features.slice(0, 40)) {
    const row = bkk.find(r => r.id === f.properties.k);
    assert.equal(f.geometry.type, 'LineString', 'a line, never a fill: it is not the park’s shape');
    assert.ok(Math.abs(ringSqm(f.geometry.coordinates) - row.officialSqm) / row.officialSqm < 0.001, `${row.id}: the circle measures the stated size`);
  }
  const m = mapParkCollection(store);
  assert.equal(m.features.length, [...grounds().values()].reduce((s, x) => s + x.map.length, 0));
  assert.deepEqual(Object.keys(m.features[0].properties), ['o', 'p', 'z']);
  // The camera frames the whole shape, a pocket park with 60 m each way.
  const big = bkk.find(r => r.grounds?.usable && r.grounds.sqm > 400000), frame = shapeFrame(big, store);
  assert.equal(frame.kind, 'grounds');
  assert.ok(frame.width > 600 && frame.points.length <= 170);
  assert.equal(shapeFrame(bkk.find(r => !shapeKind(r)), store), null);
  assert.deepEqual(provincesInView([{id: 'A', bbox: [100, 13, 101, 14]}, {id: 'B', bbox: [98, 18, 99, 19]}, {id: 'C'}], [100.4, 13.5, 100.6, 13.9]), ['A']);
});

test('the parks on the map that the register does not list are never a listing and never in a number of the register', () => {
  const {data, raw, report} = load();
  let n = 0, named = 0;
  const listed = new Set(data.rows.filter(r => r.grounds).map(r => r.grounds.osm));
  for (const [code, g] of grounds()) {
    n += g.map.length;
    assert.equal(g.map.length, raw.meta.mapParks.byProvince[code] || 0, code);
    for (const x of g.map) {
      if (x.name || x.nameEn) named++;
      assert.match(x.osm, /^[wr]\d+$/);
      assert.ok(!listed.has(x.osm), `${x.osm}: an outline matched to a listing is not also “not in the register”`);
      assert.ok(x.sqm > 0 && x.kind?.th && x.kind?.en, x.osm);
      assert.ok(x.inside.every(t => t.th && t.en && t.n > 0));
      assert.doesNotMatch(`${x.name} ${x.nameEn}`, /(?<!\d)(?:\+66|0)\d{1,2}[\s\-.]?\d{3}[\s\-.]?\d{3,4}(?!\d)|@[a-z0-9-]+\.[a-z]{2,}/i, `${x.osm}: no contact detail in a name`);
    }
  }
  assert.deepEqual([n, named], [raw.meta.mapParks.n, raw.meta.mapParks.named]);
  assert.deepEqual([n, report.counts.mapParks.rows], [2879, 2879]);
  // The register's numbers are what they are with or without that layer: nothing reads it.
  const s = summarize(filterRows(data.rows));
  assert.deepEqual([s.listed, s.counted, s.count], [raw.meta.records, raw.meta.counted, raw.meta.inTotals]);
  assert.equal(sizeSummary(data.rows, data.sizeClasses).total, raw.meta.inTotals);
  assert.equal(data.rows.length + n, raw.meta.records + raw.meta.mapParks.n, 'two sets, never one');
  assert.ok(!data.rows.some(r => /^[wr]\d+$/.test(r.id)));
  for (const src of ['js/model.js', 'js/areas.js', 'js/area-insight.js', 'js/profile-model.js', 'js/chart-model.js', 'js/levels.js', 'js/size.js']) {
    assert.doesNotMatch(readText(src), /mapParks|mapParkCollection|\.map\.filter|byOsm/, `${src}: no count, size or rank ever reads the parks on the map`);
  }
  // In a district or a subdistrict: by the code the sheet gives each one, for a count that stands beside the register's.
  const bkk = grounds().get('BKK');
  assert.equal(mapParksIn(bkk).length, bkk.map.length);
  assert.equal(mapParksIn(bkk, '1030').length, bkk.map.filter(x => String(x.sub).startsWith('1030')).length);
  assert.ok(mapParksIn(bkk, '103001').length <= mapParksIn(bkk, '1030').length);
  assert.equal(mapParksIn(null), null, 'not read yet is not “none”');
});

test('what the map holds in a park: counts inside a usable outline; the filter “มีในสวน” leaves out what is not known and says how many', () => {
  const {data, raw, report} = load();
  const things = data.things.map(t => t.id);
  assert.deepEqual(things, ['toilets', 'water', 'playground', 'fitness', 'pitch', 'track', 'pool', 'parking', 'bikeParking']);
  assert.deepEqual(data.thingFilters.map(t => t.id), ['playground', 'track', 'fitness', 'pitch', 'pool', 'toilets', 'water', 'parking', 'bikeParking', 'bikeTrack', 'dogZone', 'learning']);
  const per = Object.fromEntries(things.map(id => [id, data.rows.filter(r => onTheMap(r, id)).length]));
  assert.deepEqual(per, report.counts.grounds.inside);
  assert.equal(data.rows.filter(r => r.grounds?.usable && r.grounds.inside.length).length, report.counts.grounds.withInside);
  for (const r of data.rows.filter(x => x.grounds)) {
    if (!r.grounds.usable) { assert.deepEqual(Object.keys(r.grounds).sort(), ['cls', 'usable'], `${r.id}: of an outline the register has not accepted only its class is published — no size, nothing counted inside, no hours`); continue; }
    for (const t of r.grounds.inside) assert.ok(Number.isInteger(t.n) && t.n > 0 && t.th && t.en, `${r.id}: a count of what is mapped, never a zero`);
  }
  // The sentence of the register's own method tab stands with the data.
  assert.match(raw.meta.grounds.limits.th.join(' '), /ไม่ได้แปลว่าไม่มี/);
  assert.match(raw.meta.grounds.limits.en.join(' '), /not proof/i);
  // The filter and what it does not know.
  for (const id of ['playground', 'track', 'toilets']) {
    const shown = filterRows(data.rows, {has: id}), u = unknownUnder(data.rows, {has: id});
    assert.equal(shown.length, data.rows.filter(r => hasThing(r, id)).length);
    assert.ok(shown.length >= per[id], `${id}: what the map holds, and what the city's page names beside it`);
    assert.equal(shown.length + u.has, data.rows.length, `${id}: every listing is either shown or counted as not known`);
    assert.equal(u.size, 0);
  }
  const both = unknownUnder(data.rows, {has: 'playground', size: 'large'});
  assert.equal(filterRows(data.rows, {has: 'playground', size: 'large'}).length + both.has, filterRows(data.rows, {size: 'large'}).length);
  // Lighting, fee and dogs are printed only from columns of the register's tab, which does not hold them yet.
  assert.deepEqual(report.counts.grounds.statedColumnsNotInTheSheet, ['lit_osm', 'fee_osm', 'dog_osm']);
  assert.ok(data.rows.every(r => !r.grounds?.stated?.some(s => ['lit', 'fee', 'dog'].includes(s.id))));
});

test('the layers: grounds in two samples of the count scale with no opacity, the circle dashed, the parks on the map a quiet line; a store reads one province once', async () => {
  const src = readText('js/grounds-layers.js'), css = readText('styles.css'), theme = readText('assets/theme.css');
  assert.deepEqual(Object.keys(GROUND_LAYERS).sort(), ['circle', 'circleSelected', 'fill', 'line', 'mapHit', 'mapLine', 'selected'].sort());
  assert.ok(Array.isArray(CIRCLE_DASH) && CIRCLE_DASH.length === 2);
  assert.doesNotMatch(src, /'(fill|line)-opacity':\s*0?\.\d/, 'no opacity on a colour that carries data');
  assert.match(src, /--scale-count-2/); assert.match(src, /--scale-count-5/);
  for (const token of ['--scale-count-2', '--scale-count-5']) {
    const values = [...theme.matchAll(new RegExp(`${token}:\\s*(#[0-9A-Fa-f]{6})`, 'g'))].map(m => m[1].toUpperCase());
    assert.ok(values.length >= 1 && new Set(values).size === 1, `${token}: the same HEX on both themes (${values})`);
  }
  assert.match(css, /\.legend-marks i\.legend-grounds \{[^}]*border: 1\.5px solid var\(--scale-count-5\)[^}]*background: var\(--scale-count-2\)/);
  assert.match(css, /\.legend-marks i\.legend-circle \{[^}]*dashed var\(--scale-count-5\)/);
  assert.doesNotMatch(css.split('/* 10. Release 0.2.0')[1], /opacity:\s*0?\.\d/, 'the new styles fade nothing');
  // The store: one read per province, a failure asked for again, a listing's grounds only once its province is in.
  const {data, raw} = load();
  let reads = 0, fail = true;
  const store = createGroundsStore({kinds: raw.meta.mapParks.kinds, things: data.things, release: '20261225-r4',
    fetchJSON: async url => { reads++; assert.match(url, /^data\/grounds\/[A-Z]{3}\.json\?v=20261225-r4$/); if (/CMI/.test(url) && fail) { fail = false; throw new Error('gone'); } return docOf(url.slice(13, 16)); }});
  const row = data.rows.find(r => r.province === 'BKK' && r.grounds?.usable);
  assert.equal(store.of(row), null);
  assert.equal(store.stateOf('BKK'), '');
  const [a, b] = await Promise.all([store.ensure('BKK'), store.ensure('BKK')]);
  assert.equal(a, b);
  assert.equal(reads, 1);
  assert.equal(store.stateOf('BKK'), 'ready');
  assert.ok(store.of(row).shape.length >= 1);
  assert.equal(await store.ensure('CMI'), null);
  assert.equal(store.stateOf('CMI'), 'failed');
  assert.ok(await store.ensure('CMI'), 'asked for again on the next call');
  assert.deepEqual(store.codes(), ['BKK', 'CMI']);
  assert.equal(await store.ensure(''), null);
  assert.equal(sha256(Buffer.from('x')).length, 64);
});
