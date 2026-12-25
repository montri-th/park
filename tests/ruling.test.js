/**
 * At the owner's request (24 Dec 2026) this demo shows every listing the research register holds.
 *   1. the default view shows every listing that has a province — the ones the register has not finished checking too;
 *   2. honesty is in the labels: every listing carries its status and the reason, the headline gives the register's two
 *      numbers side by side, and no headline or description reads as a number of parks in Thailand;
 *   3. an area total adds a listing once: a part of another park, a possible part or project, a second listing or a
 *      place that is not a park stays visible with that label and is never in a total;
 *   4. a point the register has not selected is drawn with the “position not verified” cue (an open mark: no new
 *      colour, no opacity on a data colour) and that label; a point outside its listing's province is not drawn;
 *   5. what stays out whatever is shown: contact data, personal names, notes; rows a source does not allow outside
 *      (none in this register);
 *   6. the documents say so, without naming the owner.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readJSON, readText} from './helpers.js';
import {filterRows, summarize, hasPoint, verifiedPoint, unitWords, statusOf, DEFAULT_COHORT, POINT_WORDS} from '../js/model.js';
import {summarizeAreas} from '../js/areas.js';
import {summarizeAreaInsight} from '../js/area-insight.js';
import {buildAreaModel} from '../js/map-layers.js';
import {buildOverview, buildAreaProfile, orderRows} from '../js/profile-model.js';
import {buildChartModel, areaMatrix} from '../js/chart-model.js';
import {renderOverview, renderArea, parkList, headlinePair, statusParts, relatedText} from '../js/panel.js';
import {pointCollection} from '../js/pins.js';
import {dataNames} from '../js/lang.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const html = readText('index.html');

test('1 · the default view shows every listing of the register that has a province', () => {
  const {data, raw, report} = load();
  assert.equal(DEFAULT_COHORT, 'all');
  assert.equal(filterRows(data.rows).length, raw.meta.master.rows, 'no filter: every row of the master’s main tab');
  assert.equal(filterRows(data.rows, {}).filter(r => r.cohort === 'review').length, raw.meta.review, 'the listings the register has not finished checking are in the default view');
  assert.equal(report.counts.shownByDefault, raw.meta.master.rows);
  assert.equal(report.counts.withoutProvince, 0, 'a row without a province would be listed unplaced and reported: this export has none');
  assert.ok(data.rows.every(r => r.province), 'every listing is placed in the province its source declares');
  // The page opens on that view: the status filter starts at every listing, and the address writes a status only when it is not the default.
  assert.match(html, /<select id="cohort"><option value="all" selected>ทุกรายการ<\/option><option value="counted">ผ่านเกณฑ์นับ<\/option><option value="review">ยังไม่ผ่านเกณฑ์นับ<\/option><\/select>/);
  const app = readText('js/app.js');
  assert.match(app, /\$\('cohort'\)\.value = DEFAULT_COHORT;\n\s+restoreFromURL\(\);/);
  assert.match(app, /autoFocus: false/, 'the map opens on the whole country: no province is set apart and none is quiet');
});

test('2 · every listing carries its status and the reason; the reader can filter by both', () => {
  const {data} = load();
  for (const r of data.rows) {
    const parts = statusParts(r);
    assert.ok(parts.length >= 1 && parts.every(Boolean), r.id);
    if (r.cohort === 'counted') assert.deepEqual(parts, ['ผ่านเกณฑ์นับ'], r.id);
    else {
      assert.ok(['รอตรวจ', 'ไม่นับเพิ่ม'].includes(parts[0]), `${r.id}: ${parts[0]}`);
      assert.ok(parts.length >= 2, `${r.id}: a listing that does not pass says why`);
      if (parts[0] === 'รอตรวจ') assert.equal(parts[1], r.review.th, r.id);
      if (!r.total && parts[0] === 'รอตรวจ') assert.equal(parts.at(-1), 'ไม่รวมในยอดพื้นที่', `${r.id}: a possible part says an area total does not add it`);
    }
  }
  const list = text(parkList(data.rows.filter(r => r.province === 'CBI')));
  assert.ok(list.includes('ผ่านเกณฑ์นับ') && list.includes('รอตรวจ · ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้') && list.includes('ไม่นับเพิ่ม · ส่วนประกอบของ'), 'a list states each row’s status');
  assert.match(html, /<label>สถานะ<select id="cohort">/);
  assert.match(html, /<label>เหตุผล<select id="reason"><option value="">ทุกเหตุผล<\/option><\/select><\/label>/);
  assert.match(readText('js/app.js'), /const FIELDS = \['search', 'cohort', 'group', 'reason', 'size', 'has', 'province'\];/);
  // Every status and reason has its English.
  const en = dataNames({index: load().index, data}).labels;
  for (const x of [...data.reasons, ...data.roles.filter(v => v.th), ...data.meta.pointKinds]) assert.equal(en[x.th], x.en, x.id);
});

test('2 · the headline gives the register’s two numbers side by side, and nothing reads as a number of parks in Thailand', () => {
  const {data, raw, index} = load();
  const rows = filterRows(data.rows), s = summarize(rows);
  const ctx = {meta: data.meta, unit: unitWords(), index, groups: data.groups};
  const view = renderOverview({insight: summarizeAreaInsight(rows, index), summary: s, overview: buildOverview(rows, index, {groups: data.groups, reasons: data.reasons}),
    focusMode: 'none', register: {listed: s.listed, counted: s.counted, review: s.review}, ctx});
  const h2 = view.match(/<h2 class="aha-pair">([\s\S]*?)<\/h2>/)[1];
  assert.equal(text(h2).trim(), `${raw.meta.records.toLocaleString('en-US')} รายการในทะเบียนวิจัย ${raw.meta.counted} ผ่านเกณฑ์นับ`);
  assert.equal(text(headlinePair({listed: 5, counted: 1})).trim(), '5 รายการในทะเบียนวิจัย 1 ผ่านเกณฑ์นับ');
  assert.ok(text(view).includes(`อีก ${raw.meta.review.toLocaleString('en-US')} รายการ ยังไม่ผ่านเกณฑ์นับ · มากที่สุด ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้ ${load().report.counts.reviewByReason.access.toLocaleString('en-US')} รายการ`), text(view).slice(0, 300));
  // Under a status or a reason the headline keeps both numbers of the register.
  for (const f of [{cohort: 'counted'}, {cohort: 'review'}, {reason: 'access'}]) {
    const scope = filterRows(data.rows, f);
    const narrowed = renderOverview({insight: summarizeAreaInsight(scope, index), summary: summarize(scope), overview: buildOverview(scope, index, {groups: data.groups, reasons: data.reasons}),
      focusMode: 'none', register: {listed: s.listed, counted: s.counted, review: s.review}, ctx: {...ctx, unit: unitWords(f.cohort || 'all'), reason: data.reasons.find(x => x.id === f.reason) || null}});
    assert.ok(text(narrowed).includes(`${raw.meta.records.toLocaleString('en-US')} รายการในทะเบียนวิจัย ${raw.meta.counted} ผ่านเกณฑ์นับ`), JSON.stringify(f));
    assert.ok(text(narrowed).includes('กำลังดู'), JSON.stringify(f));
  }
  // The phone's first screen is the map and its dock: the dock's line carries the pair and how many do not pass yet.
  const dock = readText('js/app.js').match(/function renderMapAha[\s\S]*?\n}\n/)[0];
  assert.match(dock, /\$\{num\(reg\.listed\)\} รายการในทะเบียนวิจัย<\/span> · <span class="nowrap">\$\{num\(reg\.counted\)\} ผ่านเกณฑ์นับ<\/span>\$\{rest\}\$\{known\}/);
  // … and the known size of the reading: a lower bound, with the number of listings it adds.
  assert.match(dock, /รวมอย่างน้อย \$\{esc\(sizeText\(size\.sqm\)\)\} จาก \$\{num\(size\.known\)\} รายการที่รู้ขนาด/);
  assert.match(dock, /\$\{num\(reg\.review\)\} ยังไม่ผ่าน<\/span>/);
  // The statuses add up: pass + waiting for a check + settled as not added = every listing.
  const by = {pass: 0, wait: 0, settled: 0};
  for (const r of data.rows) by[statusOf(r).id]++;
  assert.deepEqual([by.pass, by.wait + by.settled, by.pass + by.wait + by.settled], [raw.meta.counted, raw.meta.review, raw.meta.records]);
  assert.equal(by.settled, data.rows.filter(r => r.role.settled).length);
  // The descriptions carry the two numbers of the data and no “Thailand has N parks”.
  for (const [, content] of html.matchAll(/<meta (?:name="description"|property="og:description") content="([^"]+)">/g)) {
    assert.ok(content.includes(`แสดงครบ ${raw.meta.records.toLocaleString('en-US')} รายการ`) && content.includes(`${raw.meta.counted} รายการผ่านเกณฑ์นับของทะเบียน`), content);
    assert.ok(content.includes('ที่เหลือรอตรวจหรือไม่นับเพิ่ม พร้อมเหตุผล'), 'the description says what the rest are: waiting for a check, or settled as not added — each with its reason');
    assert.doesNotMatch(content, /ประเทศไทยมี|ทั่วประเทศมี|สวนสาธารณะ \d[\d,]* แห่ง/, content);
  }
  for (const src of [html, readText('js/panel.js'), readText('js/app.js'), readText('js/lang-en.js')]) {
    assert.doesNotMatch(src, /ประเทศไทยมีสวน|Thailand has [\d,]+ (public )?parks|parks in Thailand: [\d,]+/i);
  }
  assert.equal(unitWords().one, 'รายการ', 'the unit is the listing, never a place');
});

test('3 · an area total adds a listing once: parts, possible parts, second listings and non-parks are listed and never added', () => {
  const {data, raw, index, report} = load();
  const rows = filterRows(data.rows);
  const off = rows.filter(r => !r.total);
  assert.equal(off.length, raw.meta.notInTotals);
  assert.deepEqual(Object.fromEntries(['component', 'possible', 'duplicate', 'nonpark'].map(k => [k, off.filter(r => r.role.id === k).length])),
    Object.fromEntries(['component', 'possible', 'duplicate', 'nonpark'].map(k => [k, report.counts.byRole[k]])));
  assert.ok(off.every(r => r.cohort === 'review'), 'none of them passes the count rule');
  assert.ok(rows.filter(r => r.role.id === 'main').every(r => r.total));
  // Province totals, the map's colouring, the first finding and the charts read the same totals.
  const areas = summarizeAreas(rows, index, {includeEmpty: true});
  assert.equal(areas.reduce((n, a) => n + a.count, 0), raw.meta.inTotals);
  assert.equal(areas.reduce((n, a) => n + a.listed, 0), raw.meta.records, 'every listing stays listed in its province');
  const model = buildAreaModel(rows, index);
  for (const a of areas) {
    assert.equal(a.count, a.rows.filter(r => r.total).length, a.id);
    assert.equal(a.extra, a.rows.filter(r => !r.total).length, a.id);
    assert.equal(model.byId.get(a.id).value, a.count, `${a.id}: the map colours the total`);
    assert.equal(report.counts.provinces.totalsByProvince[a.id] || 0, a.count, a.id);
  }
  const insight = summarizeAreaInsight(rows, index);
  assert.equal(insight.total, raw.meta.inTotals, 'the first finding’s denominator is the totals');
  assert.equal(insight.areas[0].value, areas.find(a => a.id === insight.areas[0].id).count);
  const chart = buildChartModel(rows, index, data.groups, {limit: 77});
  assert.equal(chart.totalRows, raw.meta.inTotals);
  assert.equal(areaMatrix(chart, {areaLimit: 77}).cells.reduce((n, c) => n + c.value, 0), raw.meta.inTotals);
  // A province where such listings exist: the tile shows the total, the list shows them all with their label.
  const cbi = buildAreaProfile(rows, 'CBI', index, data.groups, {reasons: data.reasons});
  assert.ok(cbi.extra > 0 && cbi.listed === cbi.count + cbi.extra);
  const view = renderArea(cbi, () => '#000000', {meta: data.meta, unit: unitWords(), index, groups: data.groups});
  assert.ok(text(view).includes(`ยอดพื้นที่ ${cbi.count} รายการ · อีก ${cbi.extra} รายการ เป็นหรืออาจเป็นส่วนประกอบของสวนอื่น รายการซ้ำ หรือไม่ใช่สวน แสดงในรายชื่อ ไม่รวมในยอด`));
  // A selection of such listings alone: its total is 0 and the provinces that hold them are a measured zero, never “not in the register”.
  const parts = filterRows(data.rows, {reason: 'component'});
  assert.ok(parts.length > 0 && parts.every(r => !r.total));
  const partsModel = buildAreaModel(parts, index);
  assert.equal(summarizeAreaInsight(parts, index).total, 0);
  assert.ok(partsModel.zeroCount > 0 && partsModel.areas.filter(a => a.listed > 0).every(a => a.state === 'measured_zero'));
});

test('3 · a part or a second listing stands under the listing the register ties it to — by record id, never by a name', () => {
  const {data, report} = load();
  const tied = data.rows.filter(r => r.related);
  assert.equal(tied.length, report.counts.related.byId);
  assert.ok(tied.length >= 2);
  for (const r of tied) {
    assert.ok(['component', 'duplicate'].includes(r.role.id), r.id);
    assert.equal(r.related.province, r.province, `${r.id}: shown in the same province as the listing it belongs to`);
    assert.notEqual(r.related.id, r.id);
    assert.equal(relatedText(r), `${r.role.id === 'duplicate' ? 'รายการซ้ำของ' : 'ส่วนประกอบของ'} ${r.related.name}`);
    const ordered = orderRows(data.rows.filter(x => x.province === r.province));
    assert.equal(ordered[ordered.findIndex(x => x.id === r.related.id) + 1].id, r.id, `${r.id}: right under ${r.related.id}`);
    assert.match(parkList(ordered), new RegExp(`<li class="is-part"><button type="button" class="brand-row" data-action="select-park" data-id="${r.id}"`));
  }
  // A parent the register names in words only stays a label: no link is made from a name.
  const named = data.rows.filter(r => r.parentName && !r.related);
  assert.equal(named.length + tied.filter(r => r.parentName).length, report.counts.related.parentNamedInWords);
  for (const r of named) {
    assert.equal(relatedText(r), `ส่วนประกอบของ ${r.parentName}`);
    assert.doesNotMatch(r.parentName, /PRK-|candidate|\(/, `${r.id}: the register’s working note is not published`);
  }
  assert.doesNotMatch(readText('scripts/build-data.py'), /name_th\]? ?== ?|difflib|fuzz|levenshtein/i, 'the builder joins by id only');
});

test('4 · a point the register has not selected carries the “position not verified” cue and label; a selected one does not', () => {
  const {data, raw} = load();
  const placed = data.rows.filter(hasPoint);
  const fc = pointCollection(placed);
  assert.equal(fc.features.length, placed.length, 'every published point is drawn, one symbol per listing');
  const v = new Map(fc.features.map(f => [f.properties.k, f.properties.v]));
  for (const r of placed) assert.equal(v.get(r.id), verifiedPoint(r) ? 1 : 0, r.id);
  assert.equal(fc.features.filter(f => f.properties.v === 0).length, raw.meta.points.source.n);
  assert.equal(fc.features.filter(f => f.properties.v === 1).length, raw.meta.points.reference.n + raw.meta.points.official.n, 'filled: the two kinds of point the register selected');
  const pins = readText('js/pins.js'), css = readText('styles.css'), cues = readText('js/cues.js');
  // The map: the open (outline) variant of the same shape in the same series colour for v = 0 — the sibling's own mark.
  assert.match(pins, /'icon-image': \['case', \['==', \['get', 'v'\], 1\], \['concat', 'park-cue-', \['to-string', \['get', 's'\]\]\], \['concat', 'park-cue-', \['to-string', \['get', 's'\]\], '-hollow'\]\]/);
  assert.match(pins, /if \(!verifiedPoint\(row\)\) button\.classList\.add\('is-unverified'\);/);
  assert.match(pins, /verifiedPoint\(row\) \? '' : POINT_WORDS\.source/, 'the pin’s accessible name says the position is not verified');
  assert.match(css, /\.store-pin\.is-unverified \.cue-shape \{ fill: none; stroke: var\(--pin-fill\);/);
  assert.ok(!/\.store-pin\.is-unverified[^}]*opacity/.test(css) && !/\.cue-shape\.is-open[^}]*opacity/.test(css), 'never an opacity on a data colour');
  assert.ok(!/globalAlpha/.test(cues), 'the open icon is drawn at full strength');
  assert.equal((css.match(/--series-\d+-fill/g) || []).length > 0, true);
  assert.ok(!/unverified[^;{}]*#[0-9a-f]{3,6}/i.test(css), 'no colour of its own');
  // The label, in both languages, where the point is shown.
  assert.equal(POINT_WORDS.source, 'ตำแหน่งยังไม่ยืนยัน');
  assert.equal(readJSON('scripts/dataset.json').point.kinds.find(k => k.id === 'source').en, 'Position not verified');
  assert.match(readText('js/app.js'), /cueMarkup\(series, \{className: 'is-open'\}\)\}<span>\$\{POINT_WORDS\.source\}<\/span>/, 'the map legend key names the open mark');
  assert.match(html, /โปร่ง = ตำแหน่งยังไม่ยืนยัน \(พิกัดตามแหล่ง\)/);
  assert.match(readText('js/lang-en.js'), /'ตำแหน่งยังไม่ยืนยัน': 'Position not verified'/);
  // Street View is offered at a point the register selected only, and its button names the kind of that point.
  assert.match(readText('js/panel.js'), /point: verified \? \{lat: r\.latitude, lon: r\.longitude, kind: r\.point\} : null/);
  assert.match(readText('js/ask.js'), /p\.kind === 'official' \? 'Street View ใกล้จุดตามแผนที่ทางการ' : 'Street View ใกล้จุดอ้างอิง'/);
});

test('4 · a point outside its listing’s province, a point the register holds and a value that is not a coordinate are never drawn', () => {
  const {data, report} = load();
  const left = report.checks.pointsLeftOut, byId = new Map(data.rows.map(r => [r.id, r]));
  assert.ok(left.outsideProvince.length > 0 && left.notDecimalDegrees.length > 0 && Array.isArray(left.heldByMaster));
  for (const id of [...left.outsideProvince.map(x => x.id), ...left.heldByMaster, ...left.notDecimalDegrees, ...left.invalidPerMaster, ...left.incompletePair, ...left.outsideThailand]) {
    assert.equal(hasPoint(byId.get(id)), false, id);
    assert.equal(byId.get(id).point, '', id);
  }
  assert.equal(pointCollection(data.rows).features.some(f => left.heldByMaster.includes(f.properties.k)), false);
});

test('5 · what stays out whatever is shown: contact data, personal names, notes; and no row is withheld in this register', () => {
  const {raw, report} = load();
  assert.equal(report.checks.rowsNotPublished, 0, 'the register records no source that forbids outside use: nothing is withheld');
  const strings = [...raw.districts, ...raw.agencies, ...raw.parents, ...raw.cols.name, ...raw.cols.nameEn];
  const phone = /(?<!\d)(?:\+66|0)\d{1,2}[\s\-.]?\d{3}[\s\-.]?\d{3,4}(?!\d)/;
  for (const s of strings) {
    assert.doesNotMatch(s, phone, s);
    assert.doesNotMatch(s, /@[a-z0-9-]+\.[a-z]{2,}/i, s);
    assert.doesNotMatch(s, /LINE ?(ID)?[: ]|line\.me|facebook\.com|เลขที่ \d+\/\d+|บ้านเลขที่/i, s);
  }
  for (const u of raw.urls) { assert.match(u, /^https:\/\//, u); assert.doesNotMatch(u, /google\.com\/(?:spreadsheets|document|drive)|drive\.google|docs\.google/, u); }
  for (const col of ['evidence_note', 'review_flags', 'point_method_note', 'point_written_by', 'agency_role_source', 'park_type_source', 'raw_area_text', 'row_change_id']) {
    assert.ok(raw.meta.excludedFields.includes(col), `${col}: named as not published`);
    assert.ok(!JSON.stringify(raw.cols).includes(col));
  }
  assert.ok(!('notes' in raw.cols) && !('evidence' in raw.cols) && !('phone' in raw.cols) && !('address' in raw.cols));
});

test('6 · the documents state the count rule, both numbers, and that showing every listing is at the owner’s request — without naming the owner', () => {
  const {raw} = load();
  const n = raw.meta.records.toLocaleString('en-US'), m = String(raw.meta.counted);
  for (const f of ['DATA_METHOD.md', 'README.md', 'PRODUCT_STATEMENT.md']) {
    const doc = readText(f);
    assert.ok(doc.includes(n) && new RegExp(`(?<![\\d,])${m}(?![\\d,])`).test(doc), `${f}: both numbers`);
    assert.match(doc, /ตามที่เจ้าของขอ|at the owner's request/, `${f}: at the owner’s request`);
    assert.match(doc, /ตำแหน่งยังไม่ยืนยัน|position not verified/i, `${f}: positions not verified`);
    assert.match(doc, /เกณฑ์นับ|count rule/i, `${f}: the count rule`);
    assert.doesNotMatch(doc, /ประเทศไทยมีสวน|Thailand has [\d,]+ (public )?parks/i, f);
  }
});
