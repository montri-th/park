/**
 * Park · จังหวัด → เขต/อำเภอ → แขวง/ตำบล (release 0.2.0; citymeter-shell js/shell/subareas.js). Pure: which district and
 * subdistrict a listing is in, what an open area holds, and the district table of a province.
 *
 * The outlines are the family's (CityMETER · Administrative Area, one province at a time); without them the page stays
 * at province level, as before.
 *
 * Where a listing is (the counting rule of the shared module, with this register's points):
 *   district     the district its source states, when that is an official name of a district of its province (never a
 *                near spelling); else the district the point the register selected stands in;
 *   subdistrict  the one that selected point stands in, when it lies in the same district.
 * A position nobody verified places nothing. A listing with a district and no selected point counts in its district and
 * is listed under it as one whose subdistrict cannot be said yet; a selected point in another district than the source
 * states moves nothing. No listing leaves the count of its province.
 *
 * What these levels count is what a province counts: the listings an area total adds (row.total). The register is not a
 * census, so an area without a listing is a zero only when every listing of the area above has a place (the module
 * hatches it otherwise).
 */
import {assignSubareas} from './shell/subareas.js';
import {hasPoint, verifiedPoint, provinceByCode, summarize} from './model.js';
import {buildCountRamp, classify} from './scales.js';
import {sizeSummary, perPerson} from './size.js';

const text = v => String(v ?? '').trim();
const plain = v => text(v).replace(/^(?:อำเภอ|อ\.|เขต)\s*/, '').trim();

/** The official names of a province's districts → their codes: Thai, English, and “เมือง” for the district of the capital. */
export function districtNames(districts = [], provinceTh = '') {
  const names = new Map();
  for (const d of districts) { names.set(d.name, d.code); if (d.nameEn) names.set(d.nameEn.toLowerCase(), d.code); }
  const capital = provinceTh && names.get(`เมือง${provinceTh}`);
  if (capital) names.set('เมือง', capital);
  return names;
}
/** The district a listing's source states, as a code: an exact official name, or ''. A label of two districts (“a/b”) states none. */
export const statedDistrict = (row, names) => { const name = plain(row.district); return name ? names.get(name) || names.get(name.toLowerCase()) || '' : ''; };

/** Where every listing of a read province is: Map(row id → {district, sub, why}); '' for what nobody can say. */
export function placeListings(rows, store, province) {
  const own = rows.filter(r => r.province === province), names = districtNames(store.districtsOf(province), provinceByCode(province)?.th);
  const {placeOf} = assignSubareas(own, store, {provinceOf: () => province, districtOf: r => statedDistrict(r, names),
    pointOf: r => (hasPoint(r) && verifiedPoint(r) ? [r.longitude, r.latitude] : null)});
  return new Map(own.map(r => { const p = placeOf.get(r); return [r.id, {district: p.district, sub: p.code, why: p.why}]; }));
}

/** Is a listing in a district (4 digits) or a subdistrict (6 digits)? */
export const isIn = (row, places, code) => { const p = places?.get(row.id); return Boolean(p) && (code.length === 6 ? p.sub === code : p.district === code); };
/** The listings of an open district or subdistrict; all of them when none is open. */
export const listingsIn = (rows, places, code) => (code ? rows.filter(r => isIn(r, places, code)) : rows);

/**
 * The areas of one level under the filters: the districts of a province, or the subdistricts of the open district.
 * {level: 'D' | 'S', areas, rows (the listings of the area above, placed or not), total (the listings an area total adds),
 *  counts: Map(code → listings added), n(code), colorOf(code), ramp, unplaced: {noPoint, outside, conflict} (of the
 *  listings an area total adds), lost (their sum), unplacedRows (every listing without a place, the ones no total adds
 *  too), unplacedWhy (the same three reasons over all of them), unplacedExtra (how many of them no total adds),
 *  above (the open district, null for a province), province}
 */
export function buildLevel(rows, {store, places, province, district = ''} = {}) {
  const above = district ? store.find(district) : null, areas = above ? above.units : store.districtsOf(province);
  if (!areas.length) return null;
  const shown = listingsIn(rows.filter(r => r.province === province), places, district), members = shown.filter(r => r.total);
  const counts = new Map(areas.map(a => [a.code, 0])), unplaced = {noPoint: 0, outside: 0, conflict: 0}, unplacedWhy = {noPoint: 0, outside: 0, conflict: 0}, unplacedRows = [];
  for (const r of shown) {
    const p = places.get(r.id) || {why: 'no_point'}, code = above ? p.sub : p.district;
    if (counts.has(code)) { if (r.total) counts.set(code, counts.get(code) + 1); continue; }
    const why = p.why === 'conflict' ? 'conflict' : p.why === 'outside' ? 'outside' : 'noPoint';
    unplacedRows.push(r);
    unplacedWhy[why]++;
    if (r.total) unplaced[why]++;
  }
  const ramp = buildCountRamp([...counts.values()]), n = code => counts.get(code) || 0;
  return {level: above ? 'S' : 'D', areas, rows: shown, total: members.length, counts, n, colorOf: code => (n(code) > 0 ? classify(n(code), ramp).fill : ''), ramp,
    unplaced, lost: unplaced.noPoint + unplaced.outside + unplaced.conflict, unplacedRows, unplacedWhy, unplacedExtra: unplacedRows.filter(r => !r.total).length, above, province};
}

/**
 * Everything the panel says of an open district or subdistrict: its listings (`rows`), the register's two numbers, its
 * area total with its rank among the areas of the same level, and — for a district — the level inside it.
 */
export function buildAreaView({area, rows, places, store}) {
  if (!area) return null;
  const sub = area.level === 'S', province = area.province;
  const over = buildLevel(rows, {store, places, province, district: sub ? area.district : ''});
  const inside = sub ? null : buildLevel(rows, {store, places, province, district: area.code});
  const shown = listingsIn(rows.filter(r => r.province === province), places, area.code), s = summarize(shown);
  const n = over?.n(area.code) || 0, order = over ? [...over.areas].sort((a, b) => over.n(b.code) - over.n(a.code)) : [];
  return {area, province, above: sub ? store.find(area.district) : null, rows: shown, listed: s.listed, counted: s.counted, review: s.review, count: s.count, extra: s.extra,
    points: s.points, verified: s.verified, reference: s.reference, official: s.official, unverified: s.unverified,
    n, total: over?.total || 0, lost: over?.lost || 0, rank: n ? order.findIndex(a => over.n(a.code) === n) + 1 : 0, of: over?.areas.length || 0, level: inside};
}

/**
 * The districts of a province by known park ground per registered person, every district listed (the universe is the
 * province's districts, all of them, and the caller names it): [{area, rows, total, known, sqm, people, perPerson}], the
 * most ground per person first; a district without a known size or without a number of people stands last, with what is
 * missing left empty — never a zero. `peopleOf(code)` → registered people of a district, null when not known.
 */
export function capacityTable(rows, {store, places, province, classes = [], peopleOf = () => null} = {}) {
  const list = store.districtsOf(province).map(area => {
    const mine = listingsIn(rows.filter(r => r.province === province), places, area.code), s = sizeSummary(mine, classes, {largest: 0});
    const people = peopleOf(area.code);
    return {area, rows: mine.length, total: s.total, known: s.known, sqm: s.known ? s.sqm : null, people: Number.isFinite(people) && people > 0 ? people : null,
      perPerson: s.known ? perPerson(s.sqm, people) : null};
  });
  const rank = x => (x.perPerson == null ? -1 : x.perPerson);
  return list.sort((a, b) => rank(b) - rank(a) || b.total - a.total || a.area.name.localeCompare(b.area.name, 'th'));
}
