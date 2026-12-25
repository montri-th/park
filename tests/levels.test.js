/**
 * Park · จังหวัด → เขต/อำเภอ → แขวง/ตำบล (release 0.2.0): where a listing is counted, what an open area holds, the
 * listings whose place cannot be said, and the district table of known park ground per registered person.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readText} from './helpers.js';
import {createSubareaStore, SUBAREA_SCHEMA} from '../js/shell/subareas.js';
import {districtNames, statedDistrict, placeListings, isIn, listingsIn, buildLevel, buildAreaView, capacityTable} from '../js/levels.js';
import {levelListHtml, unplacedSection, levelStateHtml, capacityTableHtml, provinceLevels, renderLevelArea} from '../js/level-panel.js';
import {sizeSummary} from '../js/size.js';
import {unitWords} from '../js/model.js';

/** Squares of 0.02° as rings of steps (1e-5 degree), the way the outlines' file writes them. */
const square = (lon, lat) => [[[Math.round(lon * 1e5), Math.round(lat * 1e5), 2000, 0, 0, 2000, -2000, 0, 0, -2000]]];
const DOC = {schema: SUBAREA_SCHEMA, province: 'BKK', retrievedOn: '2026-12-25',
  districts: [['1047', 'บางนา', 'Bang Na', 9.8e6, 100.62, 13.67], ['1009', 'พระโขนง', 'Phra Khanong', 4.9e6, 100.61, 13.70]],
  units: [['104702', 'บางนาเหนือ', '', 4.9e6, 100.61, 13.67, square(100.60, 13.66)], ['104703', 'บางนาใต้', 'Bang Na Tai', 4.9e6, 100.63, 13.67, square(100.62, 13.66)],
    ['100901', 'บางจาก', 'Bang Chak', 4.9e6, 100.61, 13.70, square(100.60, 13.69)]]};
async function storeOf(doc = DOC) {
  const store = createSubareaStore({fetchJSON: async () => doc});
  await store.ensure('BKK');
  return store;
}
/** A listing as the model gives it, for hand-made cases. */
const row = (id, {district = '', point = '', at = null, total = true, cohort = 'review', sqm = null, province = 'BKK'} = {}) => ({id, name: `สวนทดสอบ ${id}`, province, area: province, district, point, total, cohort,
  longitude: at ? at[0] : null, latitude: at ? at[1] : null, officialSqm: sqm, sqm, grounds: null, group: 0, series: 1, role: {id: 'main'}, access: {id: 'unknown'}, review: {id: 'access', th: 'ยังไม่มีหลักฐาน'}, reasons: []});
const ROWS = [
  row('a', {district: 'บางนา', point: 'official', at: [100.61, 13.67], cohort: 'counted', sqm: 1600}),          // stated district + selected point → บางนาเหนือ
  row('b', {district: 'เขตบางนา', point: 'reference', at: [100.63, 13.67], sqm: 3200}),                          // “เขต” in front of the name is read; → บางนาใต้
  row('c', {district: 'บางนา'}),                                                                                 // a district, no point → counted in the district, no subdistrict
  row('d', {district: 'บางนา', point: 'source', at: [100.61, 13.67]}),                                           // a position nobody verified places nothing
  row('e', {district: 'บางนา', point: 'reference', at: [100.61, 13.70]}),                                        // selected point in another district: nothing moves
  row('f', {district: '', point: 'official', at: [100.61, 13.70], cohort: 'counted', sqm: 800}),                 // no district stated: the selected point's → พระโขนง / บางจาก
  row('g', {district: 'บางน'}),                                                                                  // a near spelling states nothing; no point → no place
  row('h', {district: 'บางนา', point: 'official', at: [100.61, 13.67], total: false}),                           // a part: placed, never added
  row('x', {district: 'เมืองเชียงใหม่', province: 'CMI'}),                                                         // another province: not read here
];

test('the district a source states is read only as an exact official name: Thai, English, with its word in front, “เมือง” for the capital district — never a near spelling', async () => {
  const store = await storeOf(), names = districtNames(store.districtsOf('BKK'), 'กรุงเทพมหานคร');
  assert.equal(statedDistrict({district: 'บางนา'}, names), '1047');
  assert.equal(statedDistrict({district: 'เขตบางนา'}, names), '1047');
  assert.equal(statedDistrict({district: 'Bang Na'}, names), '1047');
  assert.equal(statedDistrict({district: 'bang na'}, names), '1047');
  for (const d of ['บางน', 'บางนา 2', 'บางนา/พระโขนง', '', null, undefined]) assert.equal(statedDistrict({district: d}, names), '', `${d}: states no district`);
  // “เมือง” alone is the district of the capital, where the province has one.
  const capital = districtNames([{name: 'เมืองเชียงใหม่', code: '5001'}, {name: 'สารภี', code: '5019'}], 'เชียงใหม่');
  assert.equal(statedDistrict({district: 'อำเภอเมือง'}, capital), '5001');
  assert.equal(statedDistrict({district: 'อ.เมืองเชียงใหม่'}, capital), '5001');
  assert.equal(statedDistrict({district: 'เมือง'}, names), '', 'Bangkok has no such district');
});

test('placing: the stated district, else the selected point’s; a subdistrict only from a selected point; a position nobody verified places nothing; no listing leaves its province', async () => {
  const store = await storeOf(), places = placeListings(ROWS, store, 'BKK');
  const at = id => places.get(id);
  assert.equal(places.size, 8, 'the listings of the province, every one of them');
  assert.deepEqual(at('a'), {district: '1047', sub: '104702', why: 'point'});
  assert.deepEqual(at('b'), {district: '1047', sub: '104703', why: 'point'});
  assert.deepEqual(at('c'), {district: '1047', sub: '', why: 'no_point'}, 'a district and no point: counted in the district, no subdistrict');
  assert.deepEqual(at('d'), {district: '1047', sub: '', why: 'no_point'}, 'an unverified coordinate inside บางนาเหนือ places nothing');
  assert.deepEqual(at('e'), {district: '1047', sub: '', why: 'conflict'}, 'a selected point in another district moves nothing');
  assert.deepEqual(at('f'), {district: '1009', sub: '100901', why: 'point'}, 'no district stated: the selected point decides');
  assert.deepEqual(at('g'), {district: '', sub: '', why: 'no_point'});
  assert.equal(at('x'), undefined);
  assert.ok(isIn(ROWS[0], places, '1047') && isIn(ROWS[0], places, '104702') && !isIn(ROWS[0], places, '104703') && !isIn(ROWS[6], places, '1047'));
  assert.deepEqual(listingsIn(ROWS, places, '1047').map(r => r.id), ['a', 'b', 'c', 'd', 'e', 'h']);
  assert.deepEqual(listingsIn(ROWS, places, '104702').map(r => r.id), ['a', 'h']);
  assert.equal(listingsIn(ROWS, places, '').length, ROWS.length, 'no area open: every listing');
  assert.match(readText('js/levels.js'), /pointOf: r => \(hasPoint\(r\) && verifiedPoint\(r\) \? \[r\.longitude, r\.latitude\] : null\)/);
});

test('a level counts what an area total adds; listings without a place below are kept by name with the reason; a part is placed and never added', async () => {
  const store = await storeOf(), places = placeListings(ROWS, store, 'BKK');
  const province = buildLevel(ROWS, {store, places, province: 'BKK'});
  assert.equal(province.level, 'D');
  assert.deepEqual([...province.counts], [['1047', 5], ['1009', 1]], 'บางนา: a b c d e (the part h is not added) · พระโขนง: f');
  assert.equal(province.total, 7, 'the listings of the province an area total adds');
  assert.deepEqual(province.unplacedRows.map(r => r.id), ['g']);
  assert.deepEqual([province.unplaced, province.lost, province.unplacedExtra], [{noPoint: 1, outside: 0, conflict: 0}, 1, 0]);
  assert.equal(province.n('1047') + province.n('1009') + province.lost, province.total, 'placed and not placed add up: no listing leaves its province');
  const district = buildLevel(ROWS, {store, places, province: 'BKK', district: '1047'});
  assert.equal(district.level, 'S');
  assert.deepEqual([...district.counts], [['104702', 1], ['104703', 1]]);
  assert.deepEqual(district.unplacedRows.map(r => r.id), ['c', 'd', 'e'], 'a district and no selected point, or a point elsewhere: “ยังระบุแขวงไม่ได้”, by name');
  assert.deepEqual([district.unplaced, district.unplacedWhy, district.total], [{noPoint: 2, outside: 0, conflict: 1}, {noPoint: 2, outside: 0, conflict: 1}, 5]);
  assert.equal(district.colorOf('104702').length, 7, 'a colour of the count ramp');
  assert.equal(buildLevel(ROWS, {store, places, province: 'CMI'}), null, 'outlines not read: no level, the page stays at province level');
  // A part without a place is listed with the others and said apart.
  const parts = [...ROWS, row('p', {district: '', total: false})];
  const withPart = buildLevel(parts, {store, places: placeListings(parts, store, 'BKK'), province: 'BKK'});
  assert.deepEqual([withPart.unplacedRows.map(r => r.id), withPart.lost, withPart.unplacedExtra, withPart.unplacedWhy.noPoint], [['g', 'p'], 1, 1, 2]);
});

test('an open district or subdistrict: its listings, the register’s two numbers, its rank, and the level inside it', async () => {
  const store = await storeOf(), places = placeListings(ROWS, store, 'BKK');
  const d = buildAreaView({area: store.find('1047'), rows: ROWS, places, store});
  assert.deepEqual([d.listed, d.counted, d.n, d.total, d.rank, d.of, d.lost], [6, 1, 5, 7, 1, 2, 1]);
  assert.equal(d.level.level, 'S');
  assert.deepEqual([d.official, d.reference, d.unverified], [2, 2, 1]);
  const s = buildAreaView({area: store.find('104702'), rows: ROWS, places, store});
  assert.deepEqual([s.listed, s.n, s.total, s.rank, s.of, s.level, s.above.code], [2, 1, 5, 1, 2, null, '1047']);
  assert.equal(buildAreaView({area: null, rows: ROWS, places, store}), null);
  // The view, in both languages: names from the outlines' own file, the listings by name, one provenance line.
  const ctx = {meta: load().data.meta, unit: unitWords(), index: load().index, groups: load().data.groups};
  for (const lang of ['th', 'en']) {
    const html = renderLevelArea(d, {lang, ctx, classes: load().data.sizeClasses, picture: {size: sizeSummary(d.rows, load().data.sizeClasses), mapParks: 3, mapParksShown: true}, register: {listed: 6, counted: 1}});
    assert.equal((html.match(/class="hint panel-foot provenance"/g) || []).length, 1, `${lang}: one provenance line`);
    assert.match(html, /data-action="select-subarea" data-id="104702"/);
    assert.ok(html.includes(lang === 'en' ? 'Subdistrict not known yet' : 'ยังระบุแขวงไม่ได้'), `${lang}: the listings without a subdistrict are headed`);
    for (const id of ['c', 'd', 'e']) assert.ok(html.includes(`สวนทดสอบ ${id}`), `${lang}: ${id} is listed by name`);
    assert.ok(html.includes(lang === 'en' ? 'Known size together: at least' : 'ขนาดรวมอย่างน้อย'));
    assert.doesNotMatch(html, /undefined|NaN|\[object/);
  }
  assert.match(unplacedSection(buildLevel(ROWS, {store, places, province: 'BKK'})), /ยังระบุเขตไม่ได้/);
  assert.equal(unplacedSection({unplacedRows: []}), '');
  assert.match(levelStateHtml('failed', 'BKK'), /อ่านขอบเขตเขตไม่ได้ในตอนนี้ จึงแสดงเฉพาะระดับจังหวัด/);
  assert.match(levelStateHtml('loading', 'BKK'), /aria-busy="true"/);
  assert.equal(levelStateHtml('', 'BKK'), '');
  assert.equal(provinceLevels({level: null, state: ''}), '');
  assert.match(levelListHtml(buildLevel(ROWS, {store, places, province: 'BKK'})), /data-action="select-district" data-id="1047"/);
});

test('the district table of known park ground per person: every district, the most ground first; without people or without a size the row stays and says what is missing', async () => {
  const store = await storeOf(), places = placeListings(ROWS, store, 'BKK'), classes = load().data.sizeClasses;
  const people = {1047: 8000, 1009: 1000};
  const table = capacityTable(ROWS, {store, places, province: 'BKK', classes, peopleOf: code => people[code]});
  assert.deepEqual(table.map(t => [t.area.code, t.total, t.known, t.sqm, t.people, t.perPerson]), [['1009', 1, 1, 800, 1000, 0.8], ['1047', 5, 2, 4800, 8000, 0.6]]);
  // No market file: the districts are all there, with nothing invented.
  const bare = capacityTable(ROWS, {store, places, province: 'BKK', classes});
  assert.deepEqual(bare.map(t => [t.area.code, t.people, t.perPerson]), [['1047', null, null], ['1009', null, null]]);
  const none = capacityTable(ROWS.filter(r => r.id !== 'f'), {store, places, province: 'BKK', classes, peopleOf: code => people[code]});
  assert.deepEqual(none.map(t => [t.area.code, t.known, t.sqm, t.perPerson]), [['1047', 2, 4800, 0.6], ['1009', 0, null, null]], 'a district without a known size stands last, its size left empty — never a zero');
  for (const lang of ['th', 'en']) {
    const html = capacityTableHtml(table, {lang, province: 'BKK', month: '2026-11'});
    assert.ok(html.includes(lang === 'en' ? 'Inference from the data' : 'ข้อสรุปจากข้อมูล (Inference)'), `${lang}: labelled an inference`);
    assert.ok(html.includes(lang === 'en' ? 'all 2 districts of Bangkok' : 'ทั้ง 2 เขตของกรุงเทพมหานคร'), `${lang}: the universe is named`);
    assert.ok(html.includes(lang === 'en' ? 'At least' : 'อย่างน้อย'));
    assert.equal((html.match(/<tr>/g) || []).length, 3, 'a head and every district');
    assert.doesNotMatch(html, /มาตรฐาน|เกณฑ์ขั้นต่ำ|ควรมี|standard|benchmark|should have/i, 'compared with nothing');
  }
  const missing = capacityTableHtml(none, {province: 'BKK'});
  assert.match(missing, /ยังไม่รู้ขนาดของ|ยังไม่มีรายการที่ระบุได้/);
  assert.doesNotMatch(missing, />0<|>0\.0/);
  assert.equal(capacityTableHtml([], {}), '');
  // The page shows the table only for the whole register of the province, and only where it has people.
  const app = readText('js/app.js');
  assert.match(app, /!\(state\.data\.meta\.size\?\.capacityTable \|\| \[\]\)\.includes\(province\) \|\| !wholeReading\(\) \|\| levelState\(\) !== 'ready'\) return null;/);
  assert.match(app, /const whole = peopleOf\(province\);\n  if \(!whole\) return null;/);
  assert.deepEqual(load().raw.meta.size.capacityTable, ['BKK']);
});
