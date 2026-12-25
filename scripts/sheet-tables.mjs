#!/usr/bin/env node
/**
 * Park · the tables a research sheet needs so that it says what the page says (release 0.2.0).
 *
 * Everything here is worked out by the page's own modules from the published files, so a number in a table is the number
 * the page prints: the size the page uses for a listing and its class, what the listing is drawn with, the district and
 * the subdistrict it is counted in, and the sums of every area the page can open (country, province, district,
 * subdistrict) with the known park ground per registered person where the family's market file has the people.
 *
 *   node scripts/sheet-tables.mjs --out <folder> [--subdistricts <folder>] [--market <folder>]
 *
 *   --subdistricts  the outlines of CityMETER · Administrative Area (data/subdistricts, one <CODE>.json per province);
 *                   without it the tables stop at province level
 *   --market        its market files (data/market: TH.json and areas/<CODE>.json); without it no table says people
 *
 * The tables are tab-separated UTF-8 with a header row and are written outside the repository: they are working files
 * for the research team, not part of the page. `columns.tsv` says what every column means.
 */
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {decodeDataset, setProvinces, provinceByCode, hasPoint, statusText} from '../js/model.js';
import {buildAreaIndex} from '../js/areas.js';
import {sizeSummary, sizeText, classRange, sizeSource, knownSqm, perPerson, perPersonText, UNKNOWN} from '../js/size.js';
import {decodeGrounds, shapeKind, shapeZoomOf, mapParksIn} from '../js/grounds.js';
import {sizesDiffer} from '../js/facts-panel.js';
import {placeListings, listingsIn, buildLevel, capacityTable} from '../js/levels.js';
import {createSubareaStore} from '../js/shell/subareas.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = name => { const i = process.argv.indexOf(`--${name}`); return i > 1 ? process.argv[i + 1] || '' : ''; };
const out = arg('out'), subDir = arg('subdistricts'), marketDir = arg('market');
if (!out) { console.error('usage: node scripts/sheet-tables.mjs --out <folder> [--subdistricts <folder>] [--market <folder>]'); process.exit(2); }
const readJSON = path => JSON.parse(readFileSync(path, 'utf8'));
const cell = v => (v == null || (typeof v === 'number' && !Number.isFinite(v)) ? '' : String(v).replace(/[\t\r\n]+/g, ' '));
const yes = v => (v ? 'yes' : 'no');
const round = (v, digits = 0) => (Number.isFinite(v) ? Number(v.toFixed(digits)) : '');
const COLUMNS = [];
function table(name, columns, rows) {
  for (const [column, meaning] of columns) COLUMNS.push([name, column, meaning]);
  const head = columns.map(([column]) => column);
  writeFileSync(join(out, name), `${[head, ...rows].map(r => r.map(cell).join('\t')).join('\n')}\n`);
  return rows.length;
}

const raw = readJSON(join(ROOT, 'data/parks.json'));
setProvinces(raw.provinces);
const data = decodeDataset(raw, buildAreaIndex(raw.provinces)), classes = data.sizeClasses, meta = raw.meta;
const grounds = new Map();
for (const p of raw.provinces) {
  const file = join(ROOT, 'data/grounds', `${p.id}.json`);
  if (existsSync(file)) grounds.set(p.id, decodeGrounds(readJSON(file), p.id, {kinds: meta.mapParks?.kinds || [], things: data.things}));
}

/* The outlines and the people of Administrative Area, when the folders are given. */
const store = createSubareaStore({fetchJSON: async url => readJSON(join(subDir, url.split('/').pop().split('?')[0]))});
const places = new Map();
if (subDir) for (const p of raw.provinces) { if (await store.ensure(p.id)) places.set(p.id, placeListings(data.rows, store, p.id)); }
const market = new Map();
const marketOf = file => { if (!market.has(file)) market.set(file, marketDir && existsSync(join(marketDir, file)) ? readJSON(join(marketDir, file)) : null); return market.get(file); };
function peopleOf(address) {
  const doc = marketOf(address === 'TH' ? 'TH.json' : `areas/${address.split('/')[0]}.json`), people = doc?.areas?.[address]?.p?.[0];
  return doc?.schema === 'citymeter-market/1' && Number.isFinite(people) && people > 0 ? {people, month: doc.month} : null;
}
const placeOf = r => places.get(r.province)?.get(r.id) || null;
const areaOf = code => (code ? store.find(code) : null);

mkdirSync(out, {recursive: true});
const made = {};

/* 1 · every listing: the size the page uses, its class, what it is drawn with, where it is counted */
const WHY = {point: 'selected point', no_point: 'district the source states', conflict: 'district the source states (its point lies in another district)', outside: 'district the source states (its point lies outside the outlines)'};
made['park_listing_size_and_place.tsv'] = table('park_listing_size_and_place.tsv', [
  ['park_record_id', 'the listing'], ['name_th', 'its name as the source writes it'], ['province_code', 'CityMETER province code'], ['province_th', 'province'],
  ['status_th', 'the status the page prints (the reason of a listing that waits is in the register)'], ['in_area_totals', 'yes when an area total and a size sum add the listing'],
  ['size_sqm_used', 'the size the page uses, square metres; empty = not known (never 0)'], ['size_th', 'that size as the Thai page prints it'], ['size_en', '… as the English page prints it'],
  ['size_source', 'official = area_sqm of the main tab · outline = outline_sqm of a usable outline (the page says “ประมาณ”) · unknown'], ['size_basis_th', 'the words the page prints under an official size'],
  ['official_sqm', 'area_sqm of the main tab'], ['outline_sqm', 'outline_sqm of the outline tab, when use_on_web = yes'], ['sizes_differ_more_than_a_third', 'yes: the page prints both sizes with their sources'],
  ['size_class_id', 'the page’s own size class'], ['size_class_th', 'its Thai name'], ['drawn_as', 'grounds = the outline · circle = a dashed circle of the official size round the selected point · point · none'],
  ['shape_from_zoom', 'the map zoom from which the outline or the circle is larger than the pin'], ['programme_th', 'programme the register records'], ['point_kind', 'reference · official · source (not verified) · none'],
  ['district_code', 'the district the page counts the listing in (outlines of CityMETER · Administrative Area)'], ['district_th', ''], ['subdistrict_code', 'the subdistrict; empty = “ยังระบุแขวง/ตำบลไม่ได้”'], ['subdistrict_th', ''],
  ['place_basis', 'what placed the listing'],
], data.rows.map(r => {
  const p = provinceByCode(r.province), size = knownSqm(r), cls = classes.find(c => c.id === r.sizeClass), kind = shapeKind(r), zoom = shapeZoomOf(r), at = placeOf(r);
  const district = areaOf(at?.district), sub = areaOf(at?.sub), outline = r.grounds?.usable ? r.grounds.sqm : null;
  return [r.id, r.name, r.province, p?.th, statusText(r), yes(r.total), size, size == null ? '' : sizeText(size, {exact: sizeSource(r) === 'official'}), size == null ? '' : sizeText(size, {lang: 'en', exact: sizeSource(r) === 'official'}),
    sizeSource(r) || UNKNOWN, r.sizeBasis?.th, r.officialSqm, outline, r.officialSqm != null && outline != null ? yes(sizesDiffer(r.officialSqm, outline, meta.size?.differBy)) : '',
    r.sizeClass, cls?.th || 'ยังไม่รู้ขนาด', kind || (hasPoint(r) ? 'point' : 'none'), Number.isFinite(zoom) ? zoom : '', r.programme?.th, r.point || 'none',
    at?.district, district?.name, at?.sub, sub?.name, at ? (at.district ? WHY[at.why] || at.why : 'not placed: no district stated and no selected point') : ''];
}));

/* 2 · every area the page can open: the register's two numbers, the known size and the spread, people, the parks on the map */
const mapParksOf = (province, code = '') => { const g = grounds.get(province); return g ? mapParksIn(g, code).length : 0; };
function areaRow(level, code, th, en, parent, rows, address, mapParks, unplaced = '') {
  const s = sizeSummary(rows, classes, {largest: 3}), who = peopleOf(address), per = who && s.known ? perPerson(s.sqm, who.people) : null;
  return [level, code, th, en, parent, rows.length, s.total, rows.filter(r => r.cohort === 'counted').length, s.known, s.known ? round(s.sqm, 2) : '', s.known ? sizeText(s.sqm) : '', s.known ? sizeText(s.sqm, {lang: 'en'}) : '',
    s.official, s.outline, ...s.byClass.map(c => c.count), s.unknown, who?.people, who?.month, per == null ? '' : round(per, 4), per == null ? '' : perPersonText(per), mapParks, unplaced, s.largest.map(r => r.name).join(' | ')];
}
const areaRows = [areaRow('country', 'TH', 'ประเทศไทย', 'Thailand', '', data.rows, 'TH', meta.mapParks?.n ?? '')];
for (const p of raw.provinces) {
  const code = p.id, mine = data.rows.filter(r => r.province === code), at = places.get(code), level = at ? buildLevel(data.rows, {store, places: at, province: code}) : null;
  areaRows.push(areaRow('province', code, p.name, p.nameEn, 'TH', mine, code, mapParksOf(code), level ? level.unplacedRows.length : ''));
  if (!level) continue;
  for (const d of level.areas) {
    const inD = listingsIn(mine, at, d.code), below = buildLevel(data.rows, {store, places: at, province: code, district: d.code}), parks = mapParksOf(code, d.code);
    if (!inD.length && !parks) continue;
    areaRows.push(areaRow('district', d.code, d.name, d.nameEn || '', code, inD, `${code}/D/${d.code}`, parks, below ? below.unplacedRows.length : ''));
    for (const u of below?.areas || []) {
      const inS = listingsIn(mine, at, u.code), parksS = mapParksOf(code, u.code);
      if (inS.length || parksS) areaRows.push(areaRow('subdistrict', u.code, u.name, u.nameEn || '', d.code, inS, `${code}/S/${u.code}`, parksS));
    }
  }
}
made['park_area_sums.tsv'] = table('park_area_sums.tsv', [
  ['level', 'country · province · district · subdistrict (a district or subdistrict without a listing and without a park on the map is left out)'], ['code', 'TH, the province code, or the 4- or 6-digit code of the outlines'],
  ['name_th', ''], ['name_en', ''], ['parent_code', ''], ['listings', 'every listing of the area, the ones no total adds too'], ['listings_in_area_totals', 'what the page’s area total and colour count'],
  ['pass_count_rule', 'listings that pass the register’s count rule'], ['with_known_size', 'listings in area totals whose size is known'], ['known_size_sqm', 'their sizes added: a lower bound (“อย่างน้อย”)'],
  ['known_size_th', 'as the Thai page prints it'], ['known_size_en', 'as the English page prints it'], ['size_official_n', '… of them with an official size'], ['size_outline_n', '… with the size of a usable outline'],
  ...classes.map(c => [`class_${c.id}_n`, `listings in area totals in the class “${c.th}” (${classRange(c, classes)})`]), ['size_unknown_n', 'listings in area totals whose size is not known'],
  ['registered_people', 'people in the civil register (CityMETER · Administrative Area market file); empty = no file'], ['people_month', ''],
  ['sqm_per_person_at_least', 'known_size_sqm ÷ registered_people: an inference and a lower bound, compared with no standard'], ['sqm_per_person_printed', 'as the page prints it'],
  ['map_parks_not_in_register', 'parks on OpenStreetMap that the register does not list, by the subdistrict the sheet gives them: never added to a number of the register'],
  ['listings_without_a_place_below', 'listings of the area that stand in no area of the level below (“ยังระบุ…ไม่ได้”)'], ['largest_by_known_size', 'the three largest listings of the area by known size'],
], areaRows);

/* 3 · the page's own size classes over the whole register */
const whole = sizeSummary(data.rows, classes, {largest: 0});
made['park_size_classes.tsv'] = table('park_size_classes.tsv', [
  ['size_class_id', ''], ['name_th', 'the page’s own name: not an agency’s classification'], ['name_en', ''], ['range_th', ''], ['range_en', ''],
  ['listings_in_area_totals', 'whole register'], ['known_size_sqm', 'their sizes added'], ['known_size_th', ''], ['listings_all', 'every listing, the ones no total adds too'],
], [...whole.byClass.map(c => [c.id, c.th, c.en, classRange(c, classes), classRange(c, classes, 'en'), c.count, round(c.sqm, 2), sizeText(c.sqm), data.rows.filter(r => r.sizeClass === c.id).length]),
  [UNKNOWN, 'ยังไม่รู้ขนาด', 'Size not known', '', '', whole.unknown, '', '', data.rows.filter(r => r.sizeClass === UNKNOWN).length]]);

/* 4 · the district table of the provinces the page ranks by known park ground per registered person */
const capacityRows = [];
for (const code of meta.size?.capacityTable || []) {
  const at = places.get(code);
  if (!at) continue;
  const rows = capacityTable(data.rows, {store, places: at, province: code, classes, peopleOf: c => peopleOf(`${code}/D/${c}`)?.people});
  let rank = 0;
  for (const t of rows) capacityRows.push([code, t.perPerson == null ? '' : ++rank, t.area.code, t.area.name, t.area.nameEn || '', t.total, t.known, t.sqm == null ? '' : round(t.sqm, 2), t.sqm == null ? '' : sizeText(t.sqm), t.people,
    t.perPerson == null ? '' : round(t.perPerson, 4), t.perPerson == null ? '' : perPersonText(t.perPerson), peopleOf(code)?.month]);
}
made['park_district_ground_per_person.tsv'] = table('park_district_ground_per_person.tsv', [
  ['province_code', 'the provinces the page shows this table for (data/parks.json meta.size.capacityTable)'], ['rank', 'by sqm_per_person_at_least, among districts with a known size and people'], ['district_code', ''], ['district_th', ''], ['district_en', ''],
  ['listings_in_area_totals', ''], ['with_known_size', ''], ['known_size_sqm', ''], ['known_size_th', ''], ['registered_people', ''], ['sqm_per_person_at_least', 'an inference and a lower bound'], ['sqm_per_person_printed', ''], ['people_month', ''],
], capacityRows);

/* 5 · parks on the map that the register does not list, whose middle lies inside a usable outline of a listing */
const inRing = (p, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const inShape = (p, shape) => shape.some(polygon => inRing(p, polygon[0]) && !polygon.slice(1).some(hole => inRing(p, hole)));
const byId = new Map(data.rows.map(r => [r.id, r])), insideRows = [];
for (const [code, g] of grounds) for (const x of g.map) {
  const ring = x.shape[0][0], middle = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  const host = [...g.parks.values()].find(p => inShape(middle, p.shape));
  if (host) insideRows.push([code, `https://www.openstreetmap.org/${x.osm[0] === 'w' ? 'way' : 'relation'}/${x.osm.slice(1)}`, x.name, x.nameEn, x.kind?.th, x.sqm, host.id, byId.get(host.id)?.name]);
}
made['park_map_parks_inside_a_listing_outline.tsv'] = table('park_map_parks_inside_a_listing_outline.tsv', [
  ['province_code', ''], ['osm_ref', 'the park on the map (tab of the parks not in the register)'], ['name_th', ''], ['name_en', ''], ['kind_th', ''], ['outline_sqm', ''],
  ['inside_park_record_id', 'the listing whose usable outline holds the middle of this park'], ['inside_name_th', 'to decide in the sheet: a part of that listing, or a park of its own'],
], insideRows);

made['columns.tsv'] = COLUMNS.length;
writeFileSync(join(out, 'columns.tsv'), `${[['file', 'column', 'meaning'], ...COLUMNS].map(r => r.map(cell).join('\t')).join('\n')}\n`);
console.log(JSON.stringify({out, checkedOn: meta.checkedOn || '', outlines: places.size, market: [...market.values()].filter(Boolean).length, rows: made}, null, 1));
