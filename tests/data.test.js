/**
 * The built data against the research master's own rules and the page's vocabulary (docs/new-demo/STARTER.md §6): every
 * listing of the master's main tab is in the file with its status (it passes the master's count rule, or it does not yet,
 * with the reason); an area total adds only the listings the master's count role treats as a main-park candidate;
 * nothing is published that the page does not read; every code a row carries has its words; a point keeps its kind — the
 * reference point the master selected, or the source's coordinate, not verified — and lies in the row's own province.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readJSON, readText} from './helpers.js';
import {filterRows, summarize, hasPoint, verifiedPoint, safeURL, unitWords, statusOf, statusText, pointWord, provinces, provinceByCode, provinceCodeFrom, mixOf, reasonMixOf, shortName, subName,
  productionLink, totalRows, rowValue, frameBoxOf, pinRadius, pinSizeExpression, PIN_SCALE, COHORTS, DEFAULT_COHORT, SCHEMA, PRODUCTION, STATUS, POINT_WORDS, PARK_BOX_M, SOURCE_BOX_M} from '../js/model.js';
import {GROUP_SERIES, seriesOf, CUES} from '../js/cues.js';

const config = readJSON('scripts/dataset.json');

test('the default reading is every listing; the status filter splits them by the master’s count rule', () => {
  const {data} = load();
  assert.equal(DEFAULT_COHORT, 'all');
  assert.equal(config.defaultView, 'all');
  assert.equal(data.meta.defaultView, 'all');
  assert.deepEqual(Object.keys(COHORTS), ['all', 'counted', 'review']);
  const all = filterRows(data.rows), counted = filterRows(data.rows, {cohort: 'counted'}), review = filterRows(data.rows, {cohort: 'review'});
  assert.equal(all.length, data.meta.records, 'the default view holds every listing of the file');
  assert.equal(counted.length, data.meta.counted);
  assert.equal(review.length, data.meta.review);
  assert.equal(counted.length + review.length, all.length, 'the two statuses split the listings');
  assert.ok(counted.every(r => r.cohort === 'counted' && r.review === null && r.reasons.length === 0), 'a listing that passes carries no reason');
  assert.ok(review.every(r => r.cohort === 'review' && r.review && r.reasons.length >= 1 && r.reasons[0] === r.review), 'a listing that does not pass says why, its first reason first');
  assert.equal(filterRows(data.rows, {cohort: 'nonsense'}).length, all.length, 'an unknown status reads as the default');
  // The words of the reading follow the status: a number always says what it counts, and the unit is the listing.
  assert.deepEqual([unitWords().subject, unitWords().one], ['รายการในทะเบียนวิจัย', 'รายการ']);
  assert.deepEqual([unitWords('counted').subject, unitWords('counted').one], ['รายการที่ผ่านเกณฑ์นับ', 'รายการ']);
  assert.deepEqual([unitWords('review').subject, unitWords('review').one], ['รายการที่ยังไม่ผ่านเกณฑ์นับ', 'รายการ']);
  assert.equal(unitWords('nonsense').cohort, 'all');
});

test('the file keeps every row of the export; the count rule is the master’s own, read two ways by the builder', () => {
  const {raw, data, report} = load();
  const {meta} = raw;
  assert.equal(raw.schema, SCHEMA);
  assert.equal(data.dropped, 0, 'every row names a province of the frames');
  assert.equal(data.rows.length, meta.records);
  assert.equal(meta.records, meta.master.rows, 'one row of the file per row of the master’s main tab');
  assert.equal(meta.counted + meta.review, meta.records);
  assert.equal(meta.inTotals + meta.notInTotals, meta.records);
  assert.ok(meta.counted > 0 && meta.counted < meta.inTotals && meta.inTotals < meta.records);
  assert.equal(new Set(data.rows.map(r => r.id)).size, data.rows.length, 'one row per record id');
  assert.match(meta.master.exportSha256, /^[0-9a-f]{64}$/);
  assert.equal(report.masterExportSha256, meta.master.exportSha256);
  assert.equal(meta.master.url, undefined, 'the master is named by title, tab, date and hash, never by a link');
  for (const k of ['title', 'tab', 'exportSha256', 'exportedOn', 'rows']) assert.ok(meta.master[k], k);
  // The register checks its rows in rounds: every row keeps its own day, and the days add up to every row.
  for (const k of ['checkedOn', 'checkedFrom']) assert.match(meta[k], /^\d{4}-\d{2}-\d{2}$/, k);
  assert.deepEqual([meta.checkedDays[0].day, meta.checkedDays.at(-1).day], [meta.checkedFrom, meta.checkedOn]);
  assert.deepEqual(meta.checkedDays.map(x => x.day), [...new Set(meta.checkedDays.map(x => x.day))].sort());
  for (const {day, rows} of meta.checkedDays) assert.equal(data.rows.filter(r => r.checkedOn === day).length, rows, day);
  assert.equal(meta.checkedDays.reduce((s, x) => s + x.rows, 0), meta.records);
  assert.match(meta.master.exportedOn, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(meta.registryId, config.registryId);
  assert.equal(meta.productId, config.productId);
  assert.equal(meta.datasetKey, config.datasetKey);
  // The builder's own checks, kept with the data.
  assert.equal(report.checks.countRuleByColumnsEqualsCountView, true, 'the column rule and the master’s count view name the same ids');
  // The master's decision table lags its main tab by the rows the config names and by nothing else (the builder stops
  // on any other gap): one record it does not hold yet, two whose reason the main tab has since changed.
  assert.equal(report.checks.decisionTableSplitsTheSame, config.counted.decisions.absent.length === 0);
  assert.deepEqual(report.checks.notInDecisionTable, config.counted.decisions.absent);
  assert.deepEqual(report.checks.reasonsDifferFromDecisionTable, config.counted.decisions.reasonsBehindTheMainTab);
  for (const id of [...config.counted.decisions.absent, ...config.counted.decisions.reasonsBehindTheMainTab]) assert.equal(data.rows.find(r => r.id === id)?.cohort, 'review', `${id} waits for a check, as the main tab says`);
  assert.equal(report.checks.linksDropped, 0);
  assert.equal(report.checks.rowsNotPublished, 0, 'no row of the main tab is left out of the file');
  assert.equal(report.counts.withoutProvince, 0);
  assert.deepEqual([report.counts.rows, report.counts.shownByDefault, report.counts.counted, report.counts.review], [meta.records, meta.records, meta.counted, meta.review]);
  assert.deepEqual([report.counts.inAreaTotals, report.counts.notInAreaTotals], [meta.inTotals, meta.notInTotals]);
  // The count rule is stated in both languages, with the master's own unit beside it.
  assert.ok(meta.countRule.th && meta.countRule.en && meta.countRule.unit && meta.countRule.master);
  assert.equal(meta.countRule.th, config.countRuleTh);
});

test('districts: the label the source declares, with the family’s English name of that district; one label has none', () => {
  const {raw, data} = load();
  assert.equal(raw.districtsEn.length, raw.districts.length);
  assert.deepEqual(raw.districts.filter((d, i) => !raw.districtsEn[i]), ['เวียงเก่า'], 'the family’s area index does not hold this district');
  assert.ok(raw.districtsEn.every(d => !/[\u0E00-\u0E7F]/.test(d)));
  assert.equal(data.rows.find(r => r.province === 'BKK' && r.district === 'จตุจักร').districtEn, 'Chatuchak');
  assert.equal(raw.meta.districtNames.withEnglish, raw.districts.length - 1);
  assert.equal(raw.meta.districtNames.labels, raw.districts.length);
});

test('every row: a known group, a province of the frames, words for each code, and nothing the rights gate keeps out', () => {
  const {raw, data} = load();
  const groupIds = new Set(data.groups.map(g => g.id));
  const published = new Set(['id', 'name', 'nameEn', 'index', 'group', 'groupId', 'series', 'cohort', 'review', 'reasons', 'role', 'total', 'related', 'parentName', 'access', 'operating',
    'province', 'area', 'district', 'districtEn', 'agency', 'longitude', 'latitude', 'point', 'pointRef', 'pointReadOn', 'opened', 'checkedOn', 'sources', 'sourceSites', 'haystack',
    // release 0.2.0: the size the register holds with a confirmed unit, the programme, the matched outline, the size the page uses and its class
    'officialSqm', 'sizeBasis', 'programme', 'programmeStatus', 'grounds', 'sqm', 'sizeClass',
    // release 0.3.0: what Bangkok's own page states about a park of its list
    'official']);
  for (const r of data.rows) {
    assert.match(r.id, /^PRK-[A-Z0-9]+-[0-9a-z]+$/, `${r.id}: the master's record id`);
    assert.ok(r.name, `${r.id} has a name`);
    assert.ok(groupIds.has(r.groupId), `${r.id} group ${r.groupId}`);
    assert.ok(provinceByCode(r.province), `${r.id} province ${r.province}`);
    assert.equal(r.area, r.province, 'the province is the one area level');
    assert.ok(r.access && r.operating && r.role, `${r.id}: access, status and role have their words`);
    assert.deepEqual(Object.keys(r).filter(k => !published.has(k)), [], `${r.id} carries only the fields the page reads`);
    for (const s of r.sourceSites) assert.match(s, /^[a-z0-9.-]*$/, `${r.id}: a withheld link leaves its site's name alone`);
    for (const field of ['phone', 'telephone', 'address', 'email', 'notes', 'description', 'image', 'area_rai', 'areaText']) assert.equal(r[field], undefined, `${r.id} carries no ${field}`);
    for (const field of ['name', 'nameEn', 'district', 'agency', 'parentName']) {
      assert.doesNotMatch(String(r[field] || ''), /(?<!\d)(?:\+66|0)\d{1,2}[\s\-.]?\d{3}[\s\-.]?\d{3,4}(?!\d)/, `${r.id} ${field} carries no telephone number`);
      assert.doesNotMatch(String(r[field] || ''), /@[a-z0-9-]+\.[a-z]{2,}/i, `${r.id} ${field} carries no e-mail address`);
      assert.doesNotMatch(String(r[field] || ''), /^(?:นาย|นางสาว|นาง|น\.ส\.|ดร\.|คุณ)\s*\S+\s+\S+$/, `${r.id} ${field} is not a person's name`);
      assert.doesNotMatch(String(r[field] || ''), /PRK-|candidate|https?:/i, `${r.id} ${field} carries no working note`);
    }
    assert.ok(r.sources.length >= 1, `${r.id} names a source`);
    for (const u of [...r.sources, r.pointRef].filter(Boolean)) {
      assert.equal(safeURL(u), new URL(u).href, `${r.id}: an https link`);
      assert.doesNotMatch(u, /(?:docs|drive|sheets)\.google\.com|googleusercontent\.com/, `${r.id}: never a working-file link`);
      assert.doesNotMatch(u, /\s/, `${r.id}: a link without a space`);
      assert.doesNotMatch(u, /\|(?:%20)*https?:|%20\|%20/, `${r.id}: one link, never two written on one line`);
    }
    if (r.opened) assert.match(r.opened, /^\d{4}(-\d{2}-\d{2})?$/, `${r.id} opened ${r.opened}`);
  }
  // Listings that pass: the master's rule as the page can restate it from the published codes.
  for (const r of data.rows.filter(x => x.cohort === 'counted')) {
    assert.ok(['dated', 'listed'].includes(r.operating.id), `${r.id}: evidence of use in the source period (${r.operating.id})`);
    assert.notEqual(r.access.id, 'unknown', `${r.id}: evidence of public use`);
    assert.equal(r.role.id, 'main', `${r.id}: a main-park candidate`);
  }
  // The file itself: no column the builder's declaration does not publish, and the master's working columns named as left out.
  assert.deepEqual(Object.keys(raw.cols).sort(), ['access', 'agency', 'checked', 'cohort', 'district', 'group', 'key', 'lat', 'lon', 'name', 'nameEn', 'opened', 'operating', 'parentName', 'prog', 'progStatus', 'province', 'pt', 'ptRead', 'ptRef',
    'reasons', 'related', 'review', 'role', 'size', 'sizeBasis', 'src']);
  for (const col of ['raw_area_text', 'raw_area_unit', 'evidence_note', 'review_flags', 'point_written_by', 'point_method_note', 'agency_role_source', 'release_status']) assert.ok(raw.meta.excludedFields.includes(col), `${col} is named as left out`);
  assert.ok(!JSON.stringify(raw.cols).includes('unverified'), 'no raw area value or unit is published');
});

test('groups: at most six, each bound to one LDS series and cue, each with Thai and English words', () => {
  const {data, report} = load();
  assert.ok(data.groups.length >= 1 && data.groups.length <= 6);
  assert.deepEqual(data.groups.map(g => g.id), config.groups.map(g => g.id));
  assert.deepEqual(Object.keys(GROUP_SERIES), data.groups.map(g => g.id));
  const series = data.groups.map(g => g.series);
  assert.equal(new Set(series).size, series.length, 'one series per group');
  for (const g of data.groups) {
    assert.equal(g.series, seriesOf(g.id));
    assert.ok(g.series >= 1 && g.series <= CUES.length);
    assert.ok(g.th && g.en && g.short && g.shortEn, `${g.id} has its words`);
  }
  assert.ok(!series.includes(5) && !series.includes(6), 'no cross (reads as closed) and no star (reads as a rating)');
  for (const cohort of ['all', 'counted', 'review']) {
    const mix = mixOf(filterRows(data.rows, {cohort}), data.groups).byGroup;
    assert.deepEqual(Object.fromEntries(mix.filter(g => g.count).map(g => [g.id, g.count])), report.counts.groups[cohort], cohort);
  }
});

test('reasons: each listing’s first reason, in the words of the config; the mix adds up to the listings that do not pass', () => {
  const {data, report} = load();
  assert.deepEqual(data.reasons.map(x => x.id), config.review.reasons.map(x => x.id));
  const mix = reasonMixOf(filterRows(data.rows), data.reasons);
  assert.equal(mix.reduce((s, x) => s + x.count, 0), data.meta.review);
  assert.deepEqual(Object.fromEntries(mix.filter(x => x.count).map(x => [x.id, x.count])), report.counts.reviewByReason);
  assert.deepEqual(reasonMixOf(filterRows(data.rows, {cohort: 'counted'}), data.reasons).filter(x => x.count), [], 'a listing that passes is in no reason');
  for (const x of [...data.reasons, ...data.access, ...data.operating, ...data.meta.pointKinds, ...data.roles.filter(v => !v.total)]) assert.ok(x.th && x.en, `${x.id} has its words`);
  // The reason filter reads the first reason, so it counts what the bars count.
  for (const x of mix.filter(v => v.count)) assert.equal(filterRows(data.rows, {reason: x.id}).length, x.count, x.id);
  assert.equal(filterRows(data.rows, {cohort: 'counted', reason: 'access'}).length, 0, 'a reason belongs to the listings that do not pass');
});

test('status words: passes · waiting with its reason · not added with what the master settled', () => {
  const {data} = load();
  const pass = data.rows.find(r => r.cohort === 'counted'), wait = data.rows.find(r => r.cohort === 'review' && r.total), settled = data.rows.find(r => r.role.settled);
  const possible = data.rows.find(r => r.role.id === 'possible');
  assert.deepEqual(statusOf(pass), {id: 'pass', word: STATUS.pass, why: ''});
  assert.equal(statusText(pass), 'ผ่านเกณฑ์นับ');
  assert.deepEqual([statusOf(wait).id, statusOf(wait).word, statusOf(wait).why], ['wait', 'รอตรวจ', wait.review.th]);
  assert.equal(statusText(wait), `รอตรวจ · ${wait.review.th}`);
  assert.deepEqual([statusOf(settled).id, statusOf(settled).word, statusOf(settled).why], ['settled', 'ไม่นับเพิ่ม', settled.role.th]);
  assert.equal(statusOf(possible).id, 'wait', 'a possible part still waits for a check');
  assert.equal(STATUS.outOfTotals, 'ไม่รวมในยอดพื้นที่');
  // No status word calls a listing open, verified, official or current.
  // (“จุดตามแผนที่ทางการ” names the map a point comes from — the register's own status for it — never the listing.)
  const {official, ...otherPoints} = POINT_WORDS;
  assert.equal(official, 'จุดตามแผนที่ทางการ');
  assert.deepEqual(config.point.official.when.geometry_status, ['official_map_point'], 'the word is the register’s own');
  for (const w of [...Object.values(STATUS), ...Object.values(COHORTS), ...Object.values(otherPoints), ...data.operating.map(x => x.th), ...data.access.map(x => x.th)]) {
    assert.doesNotMatch(w, /ยืนยันแล้ว|ทางการ|เปิดอยู่|เปิดบริการอยู่|ปัจจุบันเปิด/, w);
  }
  for (const x of [...data.operating, ...data.access, ...data.roles, ...data.reasons]) assert.doesNotMatch(x.en, /\b(verified|official|currently open|open now)\b/i, x.en);
});

test('points: three kinds, never mixed — the master’s selected points (a reference point in the park’s own map area, a point of an official map) and source coordinates not verified; each inside its own province', () => {
  const {raw, data, report} = load({frames: true});
  const {index} = load();
  const placed = data.rows.filter(hasPoint), ref = placed.filter(r => r.point === 'reference'), official = placed.filter(r => r.point === 'official'), src = placed.filter(r => !verifiedPoint(r));
  const p = raw.meta.points;
  assert.deepEqual([placed.length, ref.length, official.length, src.length], [p.placed, p.reference.n, p.official.n, p.source.n]);
  assert.equal(placed.filter(verifiedPoint).length, ref.length + official.length, 'a selected point is one of the two kinds the master selects');
  assert.deepEqual([report.counts.placed.all, report.counts.placed.reference.n, report.counts.placed.official.n, report.counts.placed.source.n, report.counts.placed.none], [p.placed, p.reference.n, p.official.n, p.source.n, p.none]);
  assert.equal(p.placed + p.none, raw.meta.records);
  assert.equal(ref.filter(r => r.cohort === 'counted').length, p.reference.counted);
  assert.equal(official.filter(r => r.cohort === 'counted').length, p.official.counted);
  assert.equal(src.filter(r => r.cohort === 'counted').length, p.source.counted);
  assert.deepEqual(config.point.accepted, {geometry_status: ['osm_element_matched'], point_source_type: ['osm_named_park_area_reference']}, 'the selected statuses are named, never a pattern');
  assert.deepEqual(config.point.official.when, {geometry_status: ['official_map_point'], point_source_type: ['bma_15_minute_map_point']}, 'the official map point is named, never a pattern');
  assert.deepEqual(config.point.unverified.when, {geometry_status: ['unselected;numeric_loose_TH_box_not_validated']}, 'the unverified status is named, never a pattern');
  assert.deepEqual(raw.meta.pointKinds.map(k => [k.id, k.th, k.en]), [['reference', 'จุดอ้างอิง', 'Reference point'], ['official', 'จุดตามแผนที่ทางการ', 'Official map point'], ['source', 'ตำแหน่งยังไม่ยืนยัน', 'Position not verified']]);
  const inRing = ([x, y], ring) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };
  const near = new Map(report.checks.pointsWithin2kmOutsideTheirProvince.map(x => [x.id, x]));
  for (const r of placed) {
    assert.ok(['reference', 'official', 'source'].includes(r.point), `${r.id}: a named kind, never an entrance`);
    const g = index.byId.get(r.province).feature.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    const within = polys.some(poly => inRing([r.longitude, r.latitude], poly[0]));
    // The display frames are rounded to four decimals: a point the builder found within its tolerance may sit a few metres off them.
    assert.ok(within || near.has(r.id), `${r.id} lies in ${r.province}`);
    if (near.has(r.id)) assert.ok(near.get(r.id).metresOutside <= config.point.borderToleranceM, `${r.id}: within the border tolerance`);
  }
  for (const r of ref) {
    assert.match(r.pointRef, /^https:\/\/www\.openstreetmap\.org\/(way|relation|node)\/\d+$/, `${r.id}: the point names its OpenStreetMap element`);
    assert.equal(pointWord(r), 'จุดอ้างอิง');
    assert.equal(frameBoxOf(r), PARK_BOX_M);
  }
  for (const r of official) {
    assert.equal(new URL(r.pointRef).host, config.point.official.refHost, `${r.id}: the point names the official map it comes from`);
    assert.equal(pointWord(r), 'จุดตามแผนที่ทางการ');
    assert.equal(frameBoxOf(r), PARK_BOX_M);
    assert.equal(r.province, 'BKK', `${r.id}: the official map is Bangkok's`);
  }
  for (const r of src) {
    assert.equal(r.pointRef, '', `${r.id}: a source coordinate names no OpenStreetMap element`);
    assert.equal(pointWord(r), 'ตำแหน่งยังไม่ยืนยัน');
    assert.equal(frameBoxOf(r), SOURCE_BOX_M, 'a wider frame round a position that is not verified');
  }
  for (const r of data.rows.filter(x => !hasPoint(x))) { assert.equal(r.point, ''); assert.equal(r.latitude, null); assert.equal(r.pointRef, ''); assert.equal(pointWord(r), 'ไม่มีหมุด'); }
  assert.ok(SOURCE_BOX_M > PARK_BOX_M);
  for (const k of ['readOn', 'readFrom']) assert.match(p.reference[k], /^\d{4}-\d{2}-\d{2}$/, k);
  // The points were read in rounds: every reference point keeps its own day, and the rounds add up to all of them.
  assert.deepEqual([p.reference.readDays[0].day, p.reference.readDays.at(-1).day], [p.reference.readFrom, p.reference.readOn]);
  for (const {day, rows} of p.reference.readDays) assert.equal(ref.filter(r => r.pointReadOn === day).length, rows, day);
  assert.equal(p.reference.readDays.reduce((s, x) => s + x.rows, 0), ref.length);
  assert.deepEqual([p.official.readDays[0].day, p.official.readDays.at(-1).day], [p.official.readFrom, p.official.readOn]);
  for (const {day, rows} of p.official.readDays) assert.equal(official.filter(r => r.pointReadOn === day).length, rows, day);
  // … and the days of both kinds together are the days a view of many listings names.
  assert.equal(p.readDays.reduce((s, x) => s + x.rows, 0), ref.length + official.length);
  assert.ok(data.rows.every(r => Boolean(r.pointReadOn) === verifiedPoint(r)), 'only a point the master selected has a reading day');
  assert.match(p.source.snapshot, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(p.reference.credit.url, 'https://www.openstreetmap.org/copyright');
});

test('points left out are named with the reason: outside the province, held by the master, not a decimal coordinate, half a pair, nothing collected', () => {
  const {raw, data, report} = load();
  const left = report.checks.pointsLeftOut, byId = new Map(data.rows.map(r => [r.id, r]));
  const ids = [...left.outsideProvince.map(x => x.id), ...left.outsideThailand, ...left.heldByMaster, ...left.notDecimalDegrees, ...left.invalidPerMaster, ...left.incompletePair, ...left.officialOutsideDistrict];
  assert.equal(new Set(ids).size, ids.length, 'a listing is left out for one reason');
  for (const id of ids) assert.equal(hasPoint(byId.get(id)), false, `${id}: no point in the file`);
  assert.equal(ids.length + left.notCollected, raw.meta.points.none, 'every listing without a point is accounted for');
  for (const x of left.outsideProvince) assert.ok(x.metresOutside > config.point.borderToleranceM, `${x.id}: beyond the tolerance`);
  // A point the master's log holds is not drawn; a listing's newest log row counts, so a reference point chosen later ends the hold.
  assert.ok(left.heldByMaster.every(id => !hasPoint(byId.get(id))), 'a point the master’s log holds is not drawn');
  assert.equal(config.point.borderToleranceM, 2000);
});

test('provinces: the 77 frames by production code; a listing’s province is the label its source declares', () => {
  const {raw, data, provincesGeo} = load();
  assert.equal(provinces().length, 77);
  assert.equal(provincesGeo.features.length, 77);
  assert.deepEqual(provincesGeo.features.map(f => String(f.id ?? f.properties.id)).sort(), provinces().map(p => p.code).sort());
  for (const f of provincesGeo.features) assert.deepEqual(Object.keys(f.properties).filter(k => /uuid|area_id|table/i.test(k)), [], 'a frame carries no internal identifier');
  for (const p of raw.provinces) assert.deepEqual(Object.keys(p).sort(), ['bbox', 'code', 'id', 'label', 'name', 'nameEn']);
  assert.equal(provinceCodeFrom('10'), 'BKK');
  assert.equal(provinceCodeFrom('bangkok'), 'BKK');
  assert.equal(provinceCodeFrom('กรุงเทพมหานคร'), 'BKK');
  assert.equal(provinceCodeFrom('nowhere'), '');
  const s = summarize(filterRows(data.rows));
  assert.deepEqual([s.listed, s.count, s.extra, s.counted, s.review, s.provinces], [raw.meta.records, raw.meta.inTotals, raw.meta.notInTotals, raw.meta.counted, raw.meta.review, raw.meta.provinces.all]);
  assert.equal(summarize(filterRows(data.rows, {cohort: 'counted'})).provinces, raw.meta.provinces.counted);
  assert.equal(summarize(filterRows(data.rows, {cohort: 'review'})).provinces, raw.meta.provinces.review);
  assert.equal(totalRows(data.rows).length, raw.meta.inTotals);
  assert.deepEqual([rowValue({total: true}), rowValue({total: false}), rowValue(null)], [1, 0, 0]);
  assert.equal(raw.meta.frames.sourceSha256.length, 64);
});

test('a name never reads as one of the page’s own labels (the English page translates labels and keeps names)', () => {
  const {data} = load();
  const labels = new Set([...data.groups.flatMap(g => [g.th, g.short]), ...data.reasons.map(x => x.th), ...data.access.map(x => x.th), ...data.operating.map(x => x.th), ...data.roles.map(x => x.th),
    ...data.meta.pointKinds.map(x => x.th), ...Object.values(STATUS), ...Object.values(COHORTS), ...Object.values(POINT_WORDS)]);
  labels.delete('');
  assert.deepEqual([...new Set(data.rows.flatMap(r => [r.name, r.parentName]))].filter(n => labels.has(n)), []);
});

test('search reads the name, the English name, the id, the group, the district, the agency and the province; filters intersect', () => {
  const {data} = load();
  const first = data.rows.find(r => r.nameEn);
  assert.ok(filterRows(data.rows, {search: first.nameEn.toLowerCase()}).some(r => r.id === first.id));
  assert.deepEqual(filterRows(data.rows, {search: first.id}).map(r => r.id), [first.id]);
  // A centre's name finds the park that stands at it: an alias with its evidence in scripts/dataset.json, never shown as the park's name.
  assert.deepEqual(filterRows(data.rows, {search: 'parc bangna'}).map(r => r.name), ['สวนหย่อมปาร์ค บางนา']);
  assert.ok(data.rows.every(r => !/PARC/.test(r.name + r.nameEn)));
  const bkk = filterRows(data.rows, {province: 'BKK'});
  assert.ok(bkk.length > 0 && bkk.every(r => r.province === 'BKK'));
  assert.deepEqual(filterRows(data.rows, {search: 'bangkok'}).filter(r => r.province !== 'BKK' && !/bangkok/i.test(`${r.name} ${r.nameEn} ${r.agency}`)), []);
  const group = data.groups.find(g => g.id === 'campus');
  assert.ok(filterRows(data.rows, {group: 'campus'}).every(r => r.groupId === 'campus'));
  assert.equal(filterRows(data.rows, {group: 'campus', province: 'BKK'}).length, bkk.filter(r => r.groupId === group.id).length);
  assert.deepEqual(filterRows(data.rows, {search: 'zzzz-not-a-park'}), []);
});

test('names and links: short names keep a name that is only its type word; production links carry no dataset yet', () => {
  assert.equal(shortName('สวนสาธารณะหนองประจักษ์'), 'สวนหนองประจักษ์');
  assert.equal(shortName('สวนสุขภาพบึงทุ่งสร้าง'), 'สวนบึงทุ่งสร้าง');
  assert.equal(shortName('สวนสาธารณะ'), 'สวนสาธารณะ', 'a name that is only its type word stays whole');
  assert.equal(shortName('สวนลุมพินี'), 'สวนลุมพินี');
  assert.equal(subName({nameEn: 'Lumphini Park'}), 'Lumphini Park');
  assert.equal(subName({}), '');
  assert.equal(safeURL('javascript:alert(1)'), '');
  assert.equal(safeURL('http://example.com'), '', 'https only');
  assert.equal(safeURL('https://example.com'), 'https://example.com/');
  assert.equal(PRODUCTION, 'https://landometer.com/v3/citymeter');
  assert.equal(productionLink(), PRODUCTION);
  assert.equal(productionLink({province: 'CMI'}), `${PRODUCTION}/CMI`);
  assert.ok(!/[?&]d=/.test(productionLink({province: 'CMI'})), 'production has no park dataset yet: the link opens the place alone');
});

test('symbols: one size for every listing at a zoom (the dataset gives no size to draw), growing with the zoom', () => {
  assert.equal(pinRadius(4), PIN_SCALE[0][1]);
  assert.equal(pinRadius(30), PIN_SCALE.at(-1)[1]);
  for (let z = 6; z < 18; z += 0.5) assert.ok(pinRadius(z + 0.5) >= pinRadius(z), `radius at ${z}`);
  const e = pinSizeExpression(2, 1);
  assert.deepEqual(e.slice(0, 3), ['interpolate', ['linear'], ['zoom']]);
  assert.equal(e[3], PIN_SCALE[0][0]);
  assert.equal(e[4], 1 + 2 * PIN_SCALE[0][1]);
});

test('the builder declares what it reads: the published columns, the count rule, the roles an area total adds and the point statuses', () => {
  const py = readText('scripts/build-data.py');
  assert.match(py, /--master/);
  assert.match(py, /--check/);
  assert.ok(!/requests|urllib\.request|http\.client/.test(py), 'the builder reads the export it is given and fetches nothing');
  assert.deepEqual(config.counted.countView.where, {count_eligibility: ['eligible_bounded_source_listed_metric']});
  assert.ok(config.published.includes('park_record_id') && !config.published.includes('raw_area_text') && !config.published.includes('evidence_note'));
  assert.deepEqual(Object.values(config.areaTotals.roles), ['main', 'component', 'possible', 'duplicate', 'nonpark'], 'every count role of the master has its reading');
  assert.deepEqual(config.areaTotals.values.filter(v => v.total).map(v => v.id), ['main'], 'an area total adds main-park candidates only');
  assert.deepEqual(Object.keys(config.point.none).sort(), ['unselected;incomplete_source_pair', 'unselected;invalid_source_coordinate', 'unselected;not_collected', 'unselected;official_point_outside_stated_district']);
  assert.ok(config.limitations.length >= 6);
  assert.ok(config.limitations.some(x => /at the owner's request/.test(x)), 'showing every listing is said to be at the owner’s request');
});
