/**
 * Dataset vocabulary, decoding, shared filter and summary helpers.
 *
 * Rows are the listings of “CityMETER Park Thailand — Research Master” (data/parks.json, built by
 * scripts/build-data.py). One row = one row of the master's 02_PARKS: a source identity of a park or of something a
 * source lists as one — not a field-verified place. Nothing here merges, moves or mutates a row.
 *
 * One measure (a contract, see DATA_METHOD.md §2): listings in the research register (“รายการ”). The default reading
 * shows every listing, at the owner's request — the ones the master has not finished checking too — and each carries
 * its status: it passes the master's own count rule (`cohort` counted: a main park with evidence of public use in the
 * period its source reports) or it waits for a check, with the reason. The reader can filter by the status.
 *
 * Area totals (a contract): a total adds a listing once, when the master's count role treats it as a main-park
 * candidate (`row.total`). A listing the master marks as a part of another park, a possible part or project, a second
 * listing of the same park or a place that is not a park (`row.role`) stays in every list with that label and is never
 * added to a total: it would count a place twice. The master gives no park area with a confirmed unit, so no area is
 * shown or summed.
 *
 * Area = the province the source declares for the listing (row.province, a production code). District and agency are
 * the labels the source declares and are shown as such; no district is assigned. A province without a listing of the
 * reading is not covered yet (no_data), never a measured zero.
 *
 * Points, three kinds (row.point). Two are points the master selected: 'reference' — inside the park's own
 * OpenStreetMap area — and 'official' — the point an official map gives, which the master checked against the stated
 * district. 'source' is the coordinate the listing's source gives, which the master has not verified
 * (“ตำแหน่งยังไม่ยืนยัน”). None is an entrance. A row without a point is never given one.
 *
 * Size and grounds (release 0.2.0, js/size.js): `officialSqm` is the size an official source states where the master
 * holds it with a confirmed unit; `grounds` the OpenStreetMap area the master matched to the listing (its class, and
 * for the classes the master marks for use its size, what the map holds inside it and what the map states). An outline
 * the master keeps under review is not the park's grounds: only its class is carried. Nothing here is a grade.
 */
import {seriesOf} from './cues.js';
import {knownSqm, sizeClassId} from './size.js';
import {hasThing} from './offer.js';

/** The status filter (“สถานะ”): every listing, the ones that pass the count rule, the ones that do not yet. */
export const COHORTS = Object.freeze({
  all: 'ทุกรายการ',
  counted: 'ผ่านเกณฑ์นับ',
  review: 'ยังไม่ผ่านเกณฑ์นับ',
});
export const DEFAULT_COHORT = 'all';

/** The measure: listings. `subject` follows the status on view, so a number always says what it counts. */
export const METRICS = Object.freeze({
  count: Object.freeze({id: 'count', one: 'รายการ', label: 'รายการ', subject: 'รายการ', per: 'รายการ'}),
});
const SUBJECTS = Object.freeze({
  all: Object.freeze({subject: 'รายการในทะเบียนวิจัย', label: 'รายการในทะเบียนวิจัย', one: 'รายการ', rows: 'รายการ'}),
  counted: Object.freeze({subject: 'รายการที่ผ่านเกณฑ์นับ', label: 'รายการที่ผ่านเกณฑ์นับ', one: 'รายการ', rows: 'รายการ'}),
  review: Object.freeze({subject: 'รายการที่ยังไม่ผ่านเกณฑ์นับ', label: 'รายการที่ยังไม่ผ่านเกณฑ์นับ', one: 'รายการ', rows: 'รายการ'}),
});
export const metricOf = () => METRICS.count;
/** Unit words of the reading under a status ('' = the default). */
export const unitWords = (cohort = DEFAULT_COHORT) => ({id: 'count', mode: 'count', cohort: SUBJECTS[cohort] ? cohort : DEFAULT_COHORT, ...(SUBJECTS[cohort] || SUBJECTS[DEFAULT_COHORT])});

/** The words of a listing's status (the same in lists, the table, the map cards and a listing's own panel). */
export const STATUS = Object.freeze({pass: 'ผ่านเกณฑ์นับ', wait: 'รอตรวจ', settled: 'ไม่นับเพิ่ม', outOfTotals: 'ไม่รวมในยอดพื้นที่'});
/**
 * The status of a listing as the master states it: {id, word, why}.
 *   pass     it passes the master's count rule;
 *   settled  the master has settled that it adds nothing (a part of another park, a second listing, not a park): `why`
 *            is that role;
 *   wait     it waits for a check: `why` is the reason (the master's own word, else the evidence still missing).
 */
export function statusOf(r) {
  if (r?.cohort === 'counted') return {id: 'pass', word: STATUS.pass, why: ''};
  if (r?.role?.settled) return {id: 'settled', word: STATUS.settled, why: r.role.th};
  return {id: 'wait', word: STATUS.wait, why: r?.review?.th || ''};
}
/** "รอตรวจ · ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้" — the status and its reason on one line. */
export const statusText = r => { const s = statusOf(r); return s.why ? `${s.word} · ${s.why}` : s.word; };

/** The words of a point's kind (data/parks.json `meta.pointKinds`): the two kinds the master selected, or a position not verified. */
export const POINT_WORDS = Object.freeze({reference: 'จุดอ้างอิง', official: 'จุดตามแผนที่ทางการ', source: 'ตำแหน่งยังไม่ยืนยัน', none: 'ไม่มีหมุด'});
export const pointWord = r => POINT_WORDS[r?.point] || POINT_WORDS.none;
/** A point the master selected for the listing (inside the park's own area, or the one an official map gives), not a coordinate it has not verified. */
export const verifiedPoint = r => r?.point === 'reference' || r?.point === 'official';

/** Symbol radius on the map by zoom (px): one size for every park — the dataset gives no size to draw. */
export const PIN_SCALE = Object.freeze([[6, 3.2], [8, 3.8], [10, 4.6], [12, 5.6], [14, 6.6], [16, 7.4], [18, 8]]);
export function pinRadius(zoom) {
  const s = PIN_SCALE;
  if (!(zoom > s[0][0])) return s[0][1];
  for (let i = 1; i < s.length; i++) if (zoom <= s[i][0]) return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * (zoom - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
  return s.at(-1)[1];
}
/** The same size as a MapLibre expression: min(cap, `factor` × radius) + `add` px (zoom stays the top-level input). */
export function pinSizeExpression(factor = 1, add = 0, cap = 1e6) {
  return ['interpolate', ['linear'], ['zoom'], ...PIN_SCALE.flatMap(([z, k]) => [z, add + Math.min(cap, factor * k)])];
}

/**
 * A park with a point is looked at in 3D. The dataset publishes no outline of a park, so the scene is a square round the
 * point: the camera frames PARK_BOX_M each way round a reference point the master selected, and SOURCE_BOX_M each way
 * round a position that is not verified (a wider frame: the coordinate may be off); the buildings are shaped
 * PARK_REACH_M each way.
 */
export const PARK_BOX_M = 150;
export const SOURCE_BOX_M = 450;
export const PARK_REACH_M = 350;
/** How far each way the camera frames round a listing's point. */
export const frameBoxOf = r => (verifiedPoint(r) ? PARK_BOX_M : SOURCE_BOX_M);
/** A square (a closed lon/lat ring) reaching `metres` each way from a point. Pure. */
export function squareAround(lon, lat, metres = PARK_BOX_M) {
  const dy = metres / 110574, dx = metres / (111320 * Math.cos((lat * Math.PI) / 180));
  return [[lon - dx, lat - dy], [lon + dx, lat - dy], [lon + dx, lat + dy], [lon - dx, lat + dy], [lon - dx, lat - dy]];
}

/** The value a row adds to an area total: one listing, when the master's count role adds it (row.total). */
export const rowValue = r => (r?.total ? 1 : 0);
/** The value of an aggregate ({count}: the listings added to the total). */
export const valueOf = a => a?.count || 0;
/** The rows an area total adds (the others stay listed beside them, never added). */
export const totalRows = rows => rows.filter(r => r.total);

/** Every province of the frames, keyed by the production route code (/v3/citymeter/{code}). */
let PROVINCE_LIST = [];
export function setProvinces(list) { PROVINCE_LIST = Object.freeze((list || []).map(p => Object.freeze({code: p.id, dopa: p.code, th: p.name, en: p.nameEn}))); }
export const provinces = () => PROVINCE_LIST;
export const provinceByCode = code => PROVINCE_LIST.find(p => p.code === String(code || '').toUpperCase()) || null;
/** Accept a production code (BKK), a DOPA code (10) or an English/Thai name; returns the production code or ''. */
export const provinceCodeFrom = value => {
  const v = String(value || '').trim();
  const p = PROVINCE_LIST.find(x => x.code === v.toUpperCase() || x.dopa === v || x.en.toLowerCase() === v.toLowerCase() || x.th === v);
  return p ? p.code : '';
};

/** A usable coordinate inside Thailand's bounding box (never invented). */
export const hasPoint = r => Number.isFinite(r?.latitude) && Number.isFinite(r?.longitude) &&
  r.latitude >= 5 && r.latitude <= 21 && r.longitude >= 97 && r.longitude <= 106;

const lower = v => String(v || '').toLocaleLowerCase('th-TH');

/** Label of the English name a source gives a park (shown under the Thai name; the heading on an English page). */
export const ENGLISH_NAME = 'ชื่ออังกฤษตามแหล่ง';
/** The line under a park's name: its English name where a source gives one. '' when there is none. */
export const subName = r => r?.nameEn || '';

/**
 * Short name for tight places (map labels): the common type words in front become their everyday short forms
 * (สวนสาธารณะ → สวน); the full name stays the accessible name. A name that is only its type word keeps its full form.
 */
export function shortName(name) {
  const original = String(name || '').trim();
  const short = original.replace(/^สวนสาธารณะ\s*/, 'สวน').replace(/^สวนสุขภาพ\s*/, 'สวน').trim();
  return short.replace(/^สวน/, '').trim().length >= 2 ? short : original;
}

export const SCHEMA = 'citymeter-park/2';

/**
 * Decode data/parks.json into row objects plus dictionaries.
 * `index` is the area index (js/areas.js#buildAreaIndex): every province code a row names must exist there.
 */
export function decodeDataset(json, index, only = null) {
  if (json?.schema !== SCHEMA || !json?.cols || !Array.isArray(json.cols.key)) throw new Error('Invalid park dataset');
  const c = json.cols, n = c.key.length, M = json.meta || {};
  const groups = (json.groups || []).map((g, i) => ({...g, index: i, series: g.series || seriesOf(g.id), short: g.short || g.th}));
  const reasons = (M.reviewReasons || []).map((x, i) => ({...x, index: i}));
  const access = (M.access || []).map((x, i) => ({...x, index: i}));
  const operating = (M.operating || []).map((x, i) => ({...x, index: i}));
  const roles = (M.roles || [{id: 'main', total: true, settled: false, th: '', en: ''}]).map((x, i) => ({...x, index: i}));
  const kinds = ['', ...(M.pointKinds || []).map(k => k.id)];
  const bases = M.size?.bases || [], programmes = M.programmes || [], programmeStatuses = M.programmeStatuses || [];
  const sizeClasses = M.size?.classes || [];
  // The listings the master's outlines tab names, by their position in the file (json.grounds).
  const G = json.grounds || {}, GM = M.grounds || {}, groundsAt = new Map((G.row || []).map((at, j) => [at, j]));
  const things = GM.inside || [], statedOf = (GM.stated || []).filter(x => x.id !== 'hours');
  const groundsOf = i => {
    const j = groundsAt.get(i);
    if (j === undefined) return null;
    const cls = GM.classes?.[G.cls[j]] || null, usable = Boolean(cls?.use && G.osm?.[j]);
    if (!usable) return {cls, usable: false};
    const pairs = G.inside?.[j] || [], inside = [];
    for (let k = 0; k + 1 < pairs.length; k += 2) if (things[pairs[k]]) inside.push({...things[pairs[k]], n: pairs[k + 1]});
    const stated = statedOf.map(x => ({id: x.id, value: x.values?.[G[x.id]?.[j]] || null})).filter(x => x.value);
    return {cls, usable: true, osm: G.osm[j], sqm: G.m2[j], inside, hours: G.hours?.[j] || '', stated};
  };
  // What Bangkok's own page states about a park of its list, by position in the file (json.official); null for every other listing.
  const O = json.official || {}, OM = M.official || {}, officialAt = new Map((O.row || []).map((at, j) => [at, j]));
  const officialOf = i => {
    const j = officialAt.get(i);
    if (j === undefined) return null;
    const has = (O.has[j] || []).map((k, x) => ({...OM.things?.[k], detail: O.detail?.[j]?.[x] || null})).filter(x => x.id);
    return {has, hours: O.hours[j]?.[0] || '', everyDay: Boolean(O.hours[j]?.[1]), fee: OM.fees?.[O.fee[j]] || null, opened: O.opened[j] || '', url: (json.urls || [])[O.url[j]] || ''};
  };
  const urls = json.urls || [], districts = json.districts || [], districtsEn = json.districtsEn || [], agencies = json.agencies || [], parents = json.parents || [];
  const rows = [], byIndex = new Map();
  let dropped = 0;
  for (const i of only || Array(n).keys()) { // `only`: the rows a part has brought (js/shell/parts.js)
    const province = json.provinces?.[c.province[i]]?.id || '';
    if (!province || !index?.byId.has(province)) { dropped++; continue; }
    const group = groups[c.group[i]] || groups.at(-1);
    const lat = c.lat[i], lon = c.lon[i];
    const counted = c.cohort[i] === 0;
    const role = roles[c.role?.[i] ?? 0] || roles[0];
    const placed = Number.isFinite(lat) && Number.isFinite(lon);
    const row = {
      id: c.key[i], name: c.name[i], nameEn: c.nameEn[i] || '', index: i,
      group: group.index, groupId: group.id, series: group.series,
      cohort: counted ? 'counted' : 'review',
      review: counted ? null : reasons[c.review[i]] || null,
      reasons: counted ? [] : (c.reasons[i] || []).map(j => reasons[j]).filter(Boolean),
      role, total: Boolean(role.total),
      related: null, parentName: c.parentName?.[i] >= 0 ? parents[c.parentName[i]] || '' : '',
      access: access[c.access[i]] || null, operating: operating[c.operating[i]] || null,
      province, area: province,
      district: c.district[i] >= 0 ? districts[c.district[i]] || '' : '', districtEn: c.district[i] >= 0 ? districtsEn[c.district[i]] || '' : '',
      agency: c.agency[i] >= 0 ? agencies[c.agency[i]] || '' : '',
      longitude: placed ? lon : null, latitude: placed ? lat : null,
      point: placed ? kinds[c.pt?.[i]] || '' : '',
      pointRef: c.ptRef[i] >= 0 ? urls[c.ptRef[i]] || '' : '',
      // The day this listing's selected point was read (the register adds points in rounds).
      pointReadOn: M.points?.readDays?.[c.ptRead?.[i]]?.day || '',
      // The size an official source states (square metres) with its basis; null when the register holds none.
      officialSqm: Number.isFinite(c.size?.[i]) ? c.size[i] : null, sizeBasis: bases[c.sizeBasis?.[i]] || null,
      programme: programmes[c.prog?.[i]] || null, programmeStatus: programmeStatuses[c.progStatus?.[i]] || null,
      grounds: groundsOf(i), official: officialOf(i),
      opened: c.opened[i] || '',
      // The day the register last checked this row's evidence (it checks in rounds; every row keeps its own day).
      checkedOn: M.checkedDays?.[c.checked?.[i]]?.day || M.checkedOn || '',
      sources: (c.src[i] || []).map(j => urls[j]).filter(Boolean),
      // The sites of the source links that are not published because the link's own text carries a contact detail
      // (scripts/build-data.py `link_contact`): the page names the site and says why.
      sourceSites: json.sourceSites?.[c.key[i]] || [],
    };
    byIndex.set(i, row);
    const a = index.byId.get(province);
    row.haystack = lower([row.name, row.nameEn, row.id, a?.name, a?.nameEn, row.district, row.districtEn, row.agency, group.th, group.short, group.en, row.programme?.th, row.programme?.en,
      // The name of the centre a park stands beside, when readers look for the park by it (scripts/dataset.json searchAliases).
      ...(json.aliases?.[row.id] || [])].filter(Boolean).join(' '));
    // The size the page reads (js/size.js) and its class among the page's own classes ('unknown' when it is not known).
    row.sqm = knownSqm(row);
    row.sizeClass = sizeClassId(row, sizeClasses);
    rows.push(row);
  }
  // The listing a part or a second listing belongs to, by the master's own record id (never by a name).
  for (const row of rows) { const j = c.related?.[row.index]; if (j >= 0) row.related = byIndex.get(j) || null; }
  return {meta: M, rows, groups, reasons, access, operating, roles, dropped, sizeClasses, things,
    // the things a reader can ask for with the filter “มีในสวน”: by the map or by the city's page (scripts/dataset.json official.filters)
    thingFilters: (OM.filters || GM.filters || []).map(id => things.find(x => x.id === id) || (OM.things || []).find(x => x.id === id)).filter(Boolean)};
}


/**
 * Shared filter used by map, counters, charts, panel and table.
 * f = {search, cohort, group, reason, province, size, has}. The default status is every listing; an unknown status
 * reads as the default. `reason` is the first reason a listing waits for (so the filter and the reason bars count the
 * same rows). `size` is a size class of the page or 'unknown'; `has` a thing the map holds inside the grounds or the city's page names. Neither
 * can say “no”: a listing they leave out is one whose fact is not known, and the page says how many those are
 * (unknownUnder).
 */
export function filterRows(rows, f = {}) {
  // Every word of the search, anywhere in the park's names, code, group, district, agency or province.
  const terms = lower(f.search).trim().split(/\s+/).filter(Boolean);
  const cohort = COHORTS[f.cohort] ? f.cohort : DEFAULT_COHORT;
  return rows.filter(r => {
    if (cohort !== 'all' && r.cohort !== cohort) return false;
    if (f.group && r.groupId !== f.group) return false;
    if (f.reason && r.review?.id !== f.reason) return false;
    if (f.province && r.province !== f.province) return false;
    if (f.size && r.sizeClass !== f.size) return false;
    if (f.has && !hasThing(r, f.has)) return false;
    return terms.every(t => r.haystack.includes(t));
  });
}

/**
 * What the filters “ขนาด” and “มีในสวน” leave out because it is not known: {size, has} — the listings under every
 * other filter whose size is not known (when a size class is asked for), and the ones neither source says it of (when a
 * thing is asked for: what the map does not hold and the city's page does not name is not proof that it is not there). 0 when the filter is off.
 */
export function unknownUnder(rows, f = {}) {
  const base = filterRows(rows, {...f, size: '', has: ''});
  const size = f.size && f.size !== 'unknown' ? base.filter(r => r.sizeClass === 'unknown' && (!f.has || hasThing(r, f.has))).length : 0;
  const has = f.has ? base.filter(r => !hasThing(r, f.has) && (!f.size || r.sizeClass === f.size)).length : 0;
  return {size, has};
}

/**
 * Totals for a selection. `listed` is every listing of the selection; `count` is what an area total adds (row.total);
 * `extra` are the listings shown beside it and never added. `counted` pass the count rule, `review` do not yet.
 * `points` carry a point of any kind; `verified` carry a point the master selected — `reference` inside the park's own
 * OpenStreetMap area, `official` from an official map.
 */
export function summarize(rows) {
  let points = 0, verified = 0, official = 0, counted = 0, review = 0, count = 0;
  const provinceSet = new Set();
  for (const r of rows) {
    if (hasPoint(r)) { points++; if (verifiedPoint(r)) verified++; if (r.point === 'official') official++; }
    if (r.cohort === 'counted') counted++; else review++;
    if (r.total) count++;
    if (r.province) provinceSet.add(r.province);
  }
  return {listed: rows.length, count, extra: rows.length - count, counted, review, points, verified, reference: verified - official, official, unverified: points - verified,
    provinces: provinceSet.size, areas: provinceSet.size};
}

/** Listings per group for a selection (every group listed; a group without a listing stays in the list with 0 of this selection). */
export function mixOf(rows, groups) {
  const byGroup = groups.map(g => ({id: g.id, index: g.index, series: g.series, th: g.th, short: g.short, count: 0}));
  for (const r of rows) byGroup[r.group].count++;
  return {byGroup};
}

/** Listings that do not pass the count rule, per reason (the first reason of each: the master's own word, else the evidence still missing). */
export function reasonMixOf(rows, reasons) {
  const list = reasons.map(x => ({id: x.id, index: x.index, th: x.th, count: 0}));
  for (const r of rows) if (r.review) list[r.review.index].count++;
  return list;
}

export const safeURL = value => {
  try { const u = new URL(value); return u.protocol === 'https:' && !/(^|\.)github(usercontent)?\.com$/.test(u.hostname) ? u.href : ''; }
  catch { return ''; }
};

/**
 * Production CityMETER links. Production carries no park dataset yet (the registry row research.TH.park has no product
 * dataset id), so a link opens the place alone, with no `?d=`.
 */
export const PRODUCTION = 'https://landometer.com/v3/citymeter';
export function productionLink({province = ''} = {}) {
  return province ? `${PRODUCTION}/${province}` : PRODUCTION;
}
