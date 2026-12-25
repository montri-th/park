import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readText} from './helpers.js';
import {buildOverview, buildAreaProfile, buildParkDetail} from '../js/profile-model.js';
import {renderOverview, renderArea, renderPark, renderFilterChips, provenance, parkList, openedText, districtText, statusLine, pct, num, thaiDate, thaiDateRange, withheldSites, METHOD_URL} from '../js/panel.js';
import {summarizeAreaInsight} from '../js/area-insight.js';
import {summarize, productionLink, filterRows, unitWords, hasPoint, verifiedPoint, decodeDataset, COHORTS} from '../js/model.js';
import {buildChartModel, areaMatrix} from '../js/chart-model.js';
import {buildBreadcrumb, renderBreadcrumb, breadcrumbText, productionHref, DATASET, PRODUCTION_DATASET} from '../js/breadcrumb.js';
import {CUES, CUE_PATHS, cueMarkup} from '../js/cues.js';
import {contextActions, actionBar} from '../js/ask.js';
import {createCodec} from '../js/shell/url.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/\s+/g, ' ');

/** The reading of one status (and filters), as js/app.js composes it. */
function reading(cohort = 'all', filter = {}) {
  const {data, index} = load();
  const scope = filterRows(data.rows, {cohort, ...filter});
  const register = summarize(filterRows(data.rows, {search: filter.search, group: filter.group, cohort: 'all'}));
  const other = cohort === 'all' ? [] : filterRows(data.rows, {search: filter.search, group: filter.group, cohort: cohort === 'counted' ? 'review' : 'counted'});
  const ctx = {meta: data.meta, unit: unitWords(cohort), index, groups: data.groups, filtered: Boolean(filter.group || filter.search || filter.reason), reason: data.reasons.find(x => x.id === filter.reason) || null};
  return {data, index, scope, other, ctx, register: {listed: register.listed, counted: register.counted, review: register.review}};
}
function overviewOf(cohort = 'all', filter = {}, focusMode = 'none') {
  const {data, index, scope, ctx, register} = reading(cohort, filter);
  return renderOverview({insight: summarizeAreaInsight(scope, index), summary: summarize(scope), overview: buildOverview(scope, index, {groups: data.groups, reasons: data.reasons}), focusMode, register, ctx});
}
function areaOf(id, cohort = 'all', filter = {}) {
  const {data, index, scope, other, ctx} = reading(cohort, filter);
  return renderArea(buildAreaProfile(scope, id, index, data.groups, {reasons: data.reasons, otherRows: other}), () => '#000000', ctx);
}
function parkOf(row) {
  const {data, index, scope, ctx} = reading('all');
  return renderPark(buildParkDetail(row, {scopeRows: scope, index, groups: data.groups, allRows: data.rows}), ctx);
}
const pick = f => load().data.rows.find(f);
const PARK_VIEWS = new Set(['reference', 'source', 'plain', 'waiting', 'part', 'twin', 'parent', 'possible', 'nonpark', 'named']);
function views() {
  return {
    overview: overviewOf(), overviewPass: overviewOf('counted'), overviewRest: overviewOf('review'), overviewReason: overviewOf('all', {reason: 'access'}),
    overviewParts: overviewOf('all', {reason: 'component'}), overviewCampus: overviewOf('counted', {group: 'campus'}), overviewNone: overviewOf('all', {search: 'zzzz-not-a-park'}),
    area: areaOf('BKK'), areaParts: areaOf('CBI'), areaEmpty: areaOf('CRI', 'counted'), areaRest: areaOf('CMI', 'review'),
    reference: parkOf(pick(r => r.cohort === 'counted' && verifiedPoint(r))), source: parkOf(pick(r => r.point === 'source' && r.total)),
    plain: parkOf(pick(r => r.cohort === 'counted' && !hasPoint(r))), waiting: parkOf(pick(r => r.cohort === 'review' && r.total && !hasPoint(r) && r.reasons.length > 1)),
    part: parkOf(pick(r => r.related && r.role.id === 'component')), twin: parkOf(pick(r => r.role.id === 'duplicate')), parent: parkOf(pick(r => r.related).related),
    possible: parkOf(pick(r => r.role.id === 'possible')), nonpark: parkOf(pick(r => r.role.id === 'nonpark')), named: parkOf(pick(r => r.parentName && !r.related)),
  };
}

test('every panel view ends with one provenance line — dataset · source · date · boundary, then the method — and claims nothing the register does not', () => {
  const {data} = load();
  for (const [name, html] of Object.entries(views())) {
    const t = text(html);
    for (const k of ['dataset', 'source', 'date', 'boundary']) assert.equal((html.match(new RegExp(`data-prov="${k}"`, 'g')) || []).length, 1, `${name}: ${k}`);
    assert.ok(t.includes('ชุดข้อมูล CityMETER Park'), `${name}: dataset`);
    assert.ok(/แหล่ง\s*จาก ทะเบียนวิจัย CityMETER Park · data\.go\.th · กทม\. · หน่วยงานที่ดูแลสวน/.test(t), `${name}: source`);
    // One listing says its own day of the check; every other view says the first and the last day of the rounds.
    const days = PARK_VIEWS.has(name) ? data.meta.checkedDays.map(x => thaiDate(x.day)) : [thaiDateRange(data.meta.checkedFrom, data.meta.checkedOn)];
    assert.ok(days.some(d => t.includes(`ตรวจ ${d} · อ่านทะเบียน ${thaiDate(data.meta.master.exportedOn)}`)), `${name}: the day the evidence was checked and the day the register was read`);
    assert.ok(/ขอบเขต \S/.test(t), `${name}: boundary`);
    assert.ok(html.includes(`<span class="prov-part prov-method"><a href="${METHOD_URL}"`), `${name}: the method link`);
    assert.equal((html.match(/class="hint panel-foot provenance"/g) || []).length, 1, `${name}: exactly one provenance line`);
    // (A park's own size is on screen since release 0.2.0, in ไร่-งาน-ตร.ว.; a grade of a park never is.)
    assert.ok(!/ผู้ใช้สวน|ผู้มาเยือน|ยอดขาย|รายได้|ความหนาแน่น|ต่อประชากร|คุณภาพดี|อันดับคุณภาพ|คะแนน|เรตติ้ง|ตร\.กม\./.test(t), `${name}: no visitors, sales, income, density, per-capita, quality rank or grade on screen`);
    // No listing is called open, verified, official or current; the one “ทางเข้า” on screen is the denial in a chip title, never a claim.
    assert.ok(!/ยืนยันแล้ว|เปิดอยู่|เปิดให้บริการอยู่|ทะเบียนทางการ|สวนทั้งหมดของ/.test(t), `${name}: ${(t.match(/.{0,30}(ยืนยันแล้ว|เปิดอยู่|เปิดให้บริการอยู่|ทะเบียนทางการ|สวนทั้งหมดของ).{0,20}/) || [''])[0]}`);
    assert.ok(!/undefined|NaN|\[object/.test(t), `${name}: no leaked value — ${(t.match(/.{0,30}(undefined|NaN|\[object).{0,20}/) || [''])[0]}`);
    // (The words under an official size are the register's own, and name the agency's list: “… ของ กทม. (106 แห่ง)”.)
    const own = data.meta.size.bases.reduce((x, b) => x.split(b.th).join(''), t);
    assert.ok(!/แห่ง(?![ก-๙])/.test(own.replace(/แห่งใด|แยกแห่ง/g, '')), `${name}: the unit is the listing, never “แห่ง” — ${(own.match(/.{0,30}แห่ง.{0,10}/) || [''])[0]}`);
  }
  const v = views();
  // A view names the source of the points it shows, by kind, with its date; a view without them does not.
  // One listing says the day its own point was read; a view of many says the first and the last day of the rounds.
  const refText = text(parkOf(pick(r => r.cohort === 'counted' && r.point === 'reference'))), officialText = text(parkOf(pick(r => r.point === 'official')));
  assert.ok(data.meta.points.reference.readDays.some(x => refText.includes(`จุดอ้างอิง OpenStreetMap ${thaiDate(x.day)} `)) && !refText.includes('พิกัดตามแหล่ง') && !refText.includes('จุดตามแผนที่สวน 15 นาที'));
  // … a point of the official map names that map, with the day the register read it.
  assert.ok(officialText.includes(`จุดตามแผนที่สวน 15 นาทีของ กทม. ${thaiDate(data.meta.points.official.readOn)}`) && !officialText.includes('จุดอ้างอิง OpenStreetMap') && !officialText.includes('พิกัดตามแหล่ง'));
  assert.ok(officialText.includes('จุดตามแผนที่ทางการ') && !officialText.includes('ตำแหน่งยังไม่ยืนยัน'), 'a selected point, said by its kind');
  assert.ok(text(v.overview).includes(`จุดอ้างอิง OpenStreetMap ${thaiDateRange(data.meta.points.reference.readFrom, data.meta.points.reference.readOn)}`));
  assert.ok(text(v.source).includes(`พิกัดตามแหล่ง ${thaiDate(data.meta.points.source.snapshot)}`) && !text(v.source).includes('จุดอ้างอิง OpenStreetMap'));
  assert.ok(!/จุดอ้างอิง OpenStreetMap|พิกัดตามแหล่ง/.test(text(v.plain)));
  assert.ok(text(v.overview).includes('จุดอ้างอิง OpenStreetMap') && text(v.overview).includes('จุดตามแผนที่สวน 15 นาทีของ กทม.') && text(v.overview).includes('พิกัดตามแหล่ง'));
  assert.ok(!/จุดอ้างอิง OpenStreetMap|พิกัดตามแหล่ง/.test(text(v.areaEmpty)));
  // The boundary of each view.
  assert.ok(/ขอบเขต ประเทศไทย · 77 จังหวัด/.test(text(v.overview)));
  assert.ok(/ขอบเขต กรุงเทพมหานคร/.test(text(v.area)));
  assert.ok(/ขอบเขต จังหวัดเชียงราย/.test(text(v.areaEmpty)));
  // The provenance helper alone, with the source of the area context beside the others.
  const line = text(provenance({meta: data.meta}, 'กรุงเทพมหานคร', {points: true, trend: 'คนตามอายุ: ทะเบียนราษฎร'}));
  assert.ok(line.includes('คนตามอายุ: ทะเบียนราษฎร') && line.includes('วิธีนับ'));
});

test('first screen: the register’s two numbers, what the rest wait for, the reasons, then the province with the most listings (numerator and denominator)', () => {
  const html = overviewOf(), o = text(html);
  assert.ok(o.includes('ข้อค้นพบ 2,722 รายการในทะเบียนวิจัย 607 ผ่านเกณฑ์นับ'), o.slice(0, 200));
  assert.ok(o.includes('อีก 2,115 รายการ ยังไม่ผ่านเกณฑ์นับ · มากที่สุด ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้ 1,826 รายการ'), o.slice(0, 300));
  assert.ok(o.includes('จังหวัดที่มีรายการมากที่สุด: กรุงเทพมหานคร 639 จาก 2,602 รายการ (25%) · รองลงมา นครราชสีมา 90 รายการ'), o.slice(0, 500));
  assert.ok(/2,722 รายการ .*607 ผ่านเกณฑ์นับ .*77 จังหวัด .*1,919 มีหมุด/.test(o), o.slice(0, 700));
  assert.ok(html.includes('title="จุดอ้างอิง 209 · จุดตามแผนที่ทางการ 524 · ตำแหน่งยังไม่ยืนยัน 1,186 · ไม่มีหมุด 803 รายการ"'), 'the pin tile says how many positions the register selected, by kind');
  // The reasons stand right after the figures, before the ranking: the listings that wait are not behind a switch.
  assert.ok(html.indexOf('reason-section') > html.indexOf('class="metrics"') && html.indexOf('reason-section') < html.indexOf('rank-title'));
  assert.ok(o.includes('เหตุผลที่ยังไม่ผ่านเกณฑ์นับ') && o.includes('ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้ 1,826') && o.includes('รอตรวจประเภทและการเข้าใช้ 126'));
  assert.equal((html.match(/data-action="filter-reason"/g) || []).length, 10, 'each reason filters the page');
  assert.ok(o.includes('จังหวัดที่มีรายการมากที่สุด 77 จังหวัด'));
  assert.ok(o.includes('ยอดพื้นที่ 2,602 รายการ · อีก 120 รายการ เป็นหรืออาจเป็นส่วนประกอบของสวนอื่น รายการซ้ำ หรือไม่ใช่สวน แสดงในรายชื่อ ไม่รวมในยอด'));
  assert.ok(html.includes('data-action="set-cohort" data-value="counted"') && o.includes('ดูที่ผ่านเกณฑ์นับ'), 'the listings that pass are one press away');
  assert.ok(html.includes('data-action="explore-top"') && o.includes('โฟกัสกรุงเทพมหานคร'), 'the whole country by default; the leading province is one press away');
  assert.ok(overviewOf('all', {}, 'auto').includes('data-action="clear-focus"'));
});

test('under a status or a reason the headline keeps the register’s two numbers and says what is on view', () => {
  const pass = text(overviewOf('counted'));
  assert.ok(pass.includes('2,722 รายการในทะเบียนวิจัย 607 ผ่านเกณฑ์นับ') && pass.includes('กำลังดูรายการที่ผ่านเกณฑ์นับ 607 รายการ'));
  assert.ok(pass.includes('จังหวัดที่มีรายการมากที่สุด: กรุงเทพมหานคร 595 จาก 607 รายการ (98%) · รองลงมา นราธิวาส 2 รายการ'), pass.slice(0, 400));
  assert.ok(!pass.includes('เหตุผลที่ยังไม่ผ่านเกณฑ์นับ'), 'the listings that pass have no reason to show');
  assert.ok(overviewOf('counted').includes('data-action="set-cohort" data-value="all"') && pass.includes('ดูทุกรายการ'));
  const rest = text(overviewOf('review'));
  assert.ok(rest.includes('กำลังดูรายการที่ยังไม่ผ่านเกณฑ์นับ 2,115 รายการ') && /จาก 1,995 รายการ/.test(rest), rest.slice(0, 400));
  const reason = text(overviewOf('all', {reason: 'access'}));
  assert.ok(reason.includes('กำลังดูยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้ 1,826 รายการ') && /75 จาก 1,826 รายการ/.test(reason), reason.slice(0, 400));
  // A selection an area total adds nothing of: said so, with the list one press away — never “not found”.
  const partsHtml = overviewOf('all', {reason: 'component'}), parts = text(partsHtml);
  assert.ok(parts.includes('ทั้ง 107 รายการ ไม่รวมในยอดพื้นที่ (เป็นหรืออาจเป็นส่วนประกอบของสวนอื่น รายการซ้ำ หรือไม่ใช่สวน) · ดูได้ในรายชื่อ'), parts.slice(0, 400));
  assert.ok(!parts.includes('ไม่พบ') && partsHtml.includes('data-action="open-table"'));
});

test('the finding follows the selection: one province alone, nothing found, a chosen focus', () => {
  const campus = text(overviewOf('counted', {group: 'campus'}));
  assert.ok(campus.includes('16 รายการในทะเบียนวิจัย 15 ผ่านเกณฑ์นับ'), campus.slice(0, 200));
  assert.match(campus, /ทั้ง 15 รายการ อยู่ใน ?กรุงเทพมหานคร ?จังหวัดเดียว/, campus.slice(0, 300));
  assert.ok(!/100%/.test(campus.split('ชุดข้อมูล')[0].split('เปรียบเทียบพื้นที่')[0]), 'one province alone is never “100% of itself”');
  const none = overviewOf('all', {search: 'zzzz-not-a-park'});
  assert.ok(text(none).includes('ไม่พบรายการในทะเบียนวิจัยตามตัวกรองนี้'));
  assert.ok(none.includes('data-action="clear-filter" data-id="all"'));
  assert.ok(!/<strong class="data-number">0<\/strong>/.test(none), 'an empty selection shows a dash, never 0');
  // A search that matches the register but not the status on view: the register’s numbers stay in sight.
  const off = text(overviewOf('counted', {group: 'learning_forest'}));
  assert.ok(off.includes('ไม่พบรายการที่ผ่านเกณฑ์นับตามตัวกรองนี้') && off.includes('ทะเบียนวิจัยมี 4 รายการ ตามคำค้นและประเภทนี้ · ผ่านเกณฑ์นับ 0 รายการ'), off.slice(0, 300));
});

test('a province: its total with rank and share, how many pass, its reasons, types and listings — every listing, with the ones a total does not add', () => {
  const {data} = load();
  const html = areaOf('BKK'), t = text(html);
  assert.ok(t.includes('จังหวัด กรุงเทพมหานคร') && t.includes('Bangkok'));
  assert.ok(t.includes('อันดับ 1 จาก 77 จังหวัด'));
  assert.ok(/639 รายการ .*595 ผ่านเกณฑ์นับ .*25% ของยอดทั้งประเทศ .*587 มีหมุด/.test(t), t.slice(0, 500));
  assert.ok(html.includes('title="639 จาก 2,602 รายการ"'), 'the share tile carries its numerator and denominator: what the area totals add up to, never every listing');
  assert.ok(!t.includes('% ของรายการในทะเบียนวิจัย'), 'the share is never said to be of every listing of the register');
  assert.ok(html.includes('title="ยอดพื้นที่ 639 รายการ · อีก 4 รายการแสดงในรายชื่อ ไม่รวมในยอด"'));
  assert.ok(html.includes('title="ผ่านเกณฑ์นับ 595 จาก 643 รายการในกรุงเทพมหานคร"'));
  assert.equal((html.match(/data-action="select-park"/g) || []).length, 30, 'the first thirty of its listings; the table holds them all');
  assert.ok(t.includes('ดูทั้งหมด 643 รายการ'));
  assert.ok(html.includes('data-action="filter-group" data-value="campus"') && html.includes('data-action="filter-reason" data-value="access"'));
  assert.ok(html.includes(`href="${productionLink({province: 'BKK'})}"`), 'the province opens in production (no dataset there yet)');
  assert.equal(filterRows(data.rows, {province: 'BKK'}).length, 643);
  // Under one status: what the other status holds in the province, named in its own tile.
  const pass = areaOf('BKK', 'counted');
  assert.ok(/595 รายการ .*48 ยังไม่ผ่านเกณฑ์นับ .*98% ของยอดทั้งประเทศ/.test(text(pass)), text(pass).slice(0, 400));
  assert.ok(pass.includes('title="595 จาก 607 รายการ"'));
  assert.ok(pass.includes('title="รายการที่ยังไม่ผ่านเกณฑ์นับในกรุงเทพมหานคร 48 รายการ"'));
});

test('EVID-05: a province without a listing of the status on view is not covered yet — a dash and its words, never 0; the other listings there are offered', () => {
  const html = areaOf('CRI', 'counted'), t = text(html);
  assert.ok(t.includes('ยังไม่มีรายการที่ผ่านเกณฑ์นับในจังหวัดเชียงราย'), t.slice(0, 300));
  assert.ok(t.includes('มีรายการที่ยังไม่ผ่านเกณฑ์นับ 44 รายการ') && html.includes('data-action="set-cohort" data-value="all"') && t.includes('ดูทุกรายการ'));
  assert.ok(!/<strong class="data-number">0<\/strong>/.test(html), 'no tile shows 0');
  assert.ok(!t.includes('อันดับ'), 'no rank without a listing');
  assert.ok(!html.includes('data-action="open-table"'), 'no list to open');
  // Under a narrowing filter the note says so.
  const filtered = text(areaOf('CRI', 'counted', {group: 'campus'}));
  assert.ok(filtered.includes('ยังไม่มีรายการที่ผ่านเกณฑ์นับในจังหวัดเชียงรายตามตัวกรองนี้'));
  // The same province with every listing: 44 listings, none passing — a measured 0 of that province's listings, said with its denominator.
  const all = areaOf('CRI'), a = text(all);
  assert.ok(/43 รายการ .*0 ผ่านเกณฑ์นับ/.test(a) && all.includes('title="ผ่านเกณฑ์นับ 0 จาก 44 รายการในจังหวัดเชียงราย"'), a.slice(0, 300));
  assert.ok(areaOf('nowhere') === '');
});

test('a listing that passes, with the reference point the register selected: named as one, with its OpenStreetMap element and credit', () => {
  const row = pick(r => r.cohort === 'counted' && verifiedPoint(r));
  const html = parkOf(row), t = text(html);
  assert.ok(t.includes(row.name));
  assert.ok(html.includes('title="สวนหลักที่มีหลักฐานการใช้สาธารณะ ตามเกณฑ์นับของทะเบียนวิจัย"') && t.includes('ผ่านเกณฑ์นับ'));
  assert.ok(html.includes('title="จุดอ้างอิงในพื้นที่สวนตาม OpenStreetMap ไม่ใช่ทางเข้า"'), 'the sentence about the point lives in the chip title');
  assert.ok(t.includes(`${row.latitude.toFixed(6)}, ${row.longitude.toFixed(6)}`) && t.includes('จุดอ้างอิงในพื้นที่สวน'));
  assert.ok(html.includes(`href="${row.pointRef}"`) && html.includes('href="https://www.openstreetmap.org/copyright"'), 'the point names its OpenStreetMap element and credit');
  assert.ok(t.includes(row.access.th) && t.includes(row.operating.th));
  assert.ok(t.includes(`รหัส ${row.id}`) && t.includes('เกณฑ์นับ ผ่านเกณฑ์นับ') && t.includes('ยอดพื้นที่ รวมในยอดของจังหวัด'));
  for (const u of row.sources) assert.ok(html.includes(`href="${u.replace(/&/g, '&amp;')}"`), u);
  assert.ok(html.includes('data-action="select-area" data-id="BKK"') && html.includes('rel="noopener"'));
  assert.ok(t.includes('Street View ใกล้จุดอ้างอิง'));
  assert.ok(!/class="cue-shape category-\d+ is-open"/.test(html.split('fact-chips')[0]), 'a filled mark');
  // A listing without a point says so; it stays in the province its source declares.
  const plain = text(parkOf(pick(r => r.cohort === 'counted' && !hasPoint(r))));
  assert.ok(plain.includes('ไม่มีหมุด · อยู่ในจังหวัดตามที่แหล่งระบุ') && !plain.includes('Street View'));
});

test('a listing with the source’s coordinate: “ตำแหน่งยังไม่ยืนยัน”, an open mark, the source’s date, and no Street View', () => {
  const {data} = load();
  const row = pick(r => r.point === 'source' && r.total);
  const html = parkOf(row), t = text(html);
  assert.ok(html.includes('title="พิกัดตามที่แหล่งระบุ ทะเบียนวิจัยยังไม่ได้ตรวจ ไม่ใช่ทางเข้า"') && t.includes('ตำแหน่งยังไม่ยืนยัน'));
  assert.ok(t.includes(`ตำแหน่งยังไม่ยืนยัน · พิกัดตามที่แหล่งระบุ · ข้อมูลแหล่ง ${thaiDate(data.meta.points.source.snapshot)} · ทะเบียนวิจัยยังไม่ได้ตรวจ`), t.slice(t.indexOf('พิกัด')).slice(0, 200));
  assert.match(html, /<span class="identity-cue"><svg class="cue-shape category-\d+ is-open"/, 'the open mark of its pin');
  assert.ok(!t.includes('Street View') && !html.includes('openstreetmap.org/way'), 'no Street View and no OpenStreetMap element for a coordinate the register has not selected');
});

test('a listing that waits: its status and first reason on the chip, every reason in the master’s order in the details, never called passing', () => {
  const row = pick(r => r.cohort === 'review' && r.total && r.reasons.length > 1);
  const html = parkOf(row), t = text(html);
  assert.ok(t.includes(`รอตรวจ · ${row.review.th}`));
  assert.ok(html.includes('class="fact-chip is-quiet" title="ทะเบียนวิจัยยังตรวจไม่เสร็จ"'));
  assert.ok(!/class="fact-chip"[^>]*>[^<]*<i[^>]*><\/i>ผ่านเกณฑ์นับ/.test(html), 'no passing chip');
  const because = t.slice(t.indexOf('เกณฑ์นับ รอตรวจ'));
  let at = -1;
  for (const x of row.reasons) { const i = because.indexOf(x.th); assert.ok(i > at, x.th); at = i; }
  assert.ok(t.includes('ยอดพื้นที่ รวมในยอดของจังหวัด'));
  assert.equal(statusLine(row), `รอตรวจ · ${row.review.th}`);
});

test('listings an area total does not add: the label of what the register settled, the listing it is tied to one press away, its parts listed under the parent', () => {
  const part = pick(r => r.related && r.role.id === 'component'), html = parkOf(part), t = text(html);
  assert.ok(t.includes('ไม่นับเพิ่ม') && t.includes(`ส่วนประกอบของ ${part.related.name}`));
  assert.ok(html.includes(`data-action="select-park" data-id="${part.related.id}" title="เปิดรายการที่ทะเบียนวิจัยผูกไว้"`));
  assert.ok(t.includes(`ยอดพื้นที่ ไม่รวมในยอดพื้นที่ · ส่วนประกอบของ ${part.related.name}`));
  assert.equal(statusLine(part), `ไม่นับเพิ่ม · ส่วนประกอบของ ${part.related.name}`);
  const parent = text(parkOf(part.related));
  assert.ok(parent.includes('รายการที่ผูกกับสวนนี้ 1 รายการ · ไม่รวมในยอดพื้นที่') && parent.includes(part.name));
  const twin = pick(r => r.role.id === 'duplicate');
  assert.ok(text(parkOf(twin)).includes(`รายการซ้ำของ ${twin.related.name}`));
  // A parent the register names in words: a label, never a link.
  const named = pick(r => r.parentName && !r.related), namedHtml = parkOf(named);
  assert.ok(text(namedHtml).includes(`ไม่นับเพิ่ม · ส่วนประกอบของ ${named.parentName}`));
  assert.ok(!/data-action="select-park"/.test(namedHtml.split('source-details')[0]), 'no link from a name');
  // A possible part still waits: its reason, and that a total does not add it.
  const possible = pick(r => r.role.id === 'possible'), p = parkOf(possible);
  assert.ok(text(p).includes(`รอตรวจ · ${possible.review.th}`) && text(p).includes('ไม่รวมในยอดพื้นที่'));
  assert.ok(p.includes('title="ยอดของจังหวัดไม่บวกรายการนี้ จนกว่าทะเบียนวิจัยจะตรวจว่าเป็นสวนแยกแห่ง"'));
  assert.equal(statusLine(possible), `รอตรวจ · ${possible.review.th} · ไม่รวมในยอดพื้นที่`);
  // A place the register found is not a park: said so.
  assert.ok(text(parkOf(pick(r => r.role.id === 'nonpark'))).includes('ไม่นับเพิ่ม · สถานที่ประเภทอื่น ไม่ใช่สวน'));
});

test('a source whose link is not published: the site’s name and the reason, in both languages, never the link', () => {
  const {raw, index, data} = load();
  assert.deepEqual(raw.sourceSites, {}, 'this release withholds no link: every published link passed the check');
  assert.ok(data.rows.every(r => r.sourceSites.length === 0 && r.sources.length > 0));
  // The same file with one listing whose link is withheld.
  const id = raw.cols.key[0];
  const row = decodeDataset({...raw, sourceSites: {[id]: ['example.org']}}, index).rows.find(r => r.id === id);
  const html = parkOf({...row, sources: []});
  assert.ok(html.includes('<span class="source-site" translate="no">example.org</span>'));
  assert.ok(text(html).includes('ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง') && text(html).includes('ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ'));
  assert.doesNotMatch(html, /href="https:\/\/example\.org/);
  // Beside links that are published, the site stands under them; without a site's name the reason still shows.
  assert.ok(text(withheldSites([''])).trim() === 'ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ');
  assert.equal(withheldSites([]), '');
  const en = readText('js/lang-en.js');
  for (const th of ['ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง', 'ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ']) assert.ok(en.includes(`'${th}': '`), th);
});

test('lists and small helpers', () => {
  const {data} = load();
  const rows = [data.rows.find(r => r.nameEn && r.cohort === 'counted'), data.rows.find(r => r.cohort === 'review' && r.total)];
  const html = parkList(rows, {showArea: true});
  assert.equal((html.match(/data-action="select-park"/g) || []).length, 2);
  assert.ok(html.includes('ชื่ออังกฤษตามแหล่ง') && html.includes(`<span lang="en">${rows[0].nameEn}`), 'the English name a source gives, labelled');
  assert.ok(text(html).includes('ผ่านเกณฑ์นับ') && text(html).includes(`รอตรวจ · ${rows[1].review.th}`));
  assert.ok(!/is-open/.test(html), 'in a list the mark says the type; the status is in words');
  assert.equal(openedText('2025-09-03'), 'เปิดให้ใช้ 3 ก.ย. 2568');
  assert.equal(openedText('1980'), 'เปิดให้ใช้ปี 2523');
  assert.equal(openedText(''), '');
  assert.equal(openedText('about 1990'), '', 'only a date the master judged, at its precision');
  assert.equal(districtText({district: 'จตุจักร', province: 'BKK'}), 'เขตจตุจักร');
  assert.equal(districtText({district: 'เมืองเชียงใหม่', province: 'CMI'}), 'อำเภอเมืองเชียงใหม่');
  assert.equal(districtText({district: '', province: 'CMI'}), '');
  assert.equal(pct(0, 0), '—');
  assert.equal(pct(1, 1000), '<1%');
  assert.equal(pct(69, 81), '85%');
  assert.equal(thaiDate('2026-11-13'), '13 พ.ย. 2569');
  assert.deepEqual([thaiDateRange('2026-11-13', '2026-12-25'), thaiDateRange('2025-11-13', '2026-12-25'), thaiDateRange('2026-12-25', '2026-12-25'), thaiDateRange('', '2026-12-25')],
    ['13 พ.ย. – 25 ธ.ค. 2569', '13 พ.ย. 2568 – 25 ธ.ค. 2569', '25 ธ.ค. 2569', '25 ธ.ค. 2569']);
  // Dates the master judged: every one renders.
  for (const r of data.rows.filter(x => x.opened)) assert.ok(openedText(r.opened), `${r.id} ${r.opened}`);
});

test('filter chips: one per active filter, the default status is not a filter, a clear-all at the end', () => {
  const labels = {cohort: COHORTS, group: {campus: 'สวนในมหาวิทยาลัย'}, reason: {access: 'ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้'}, province: {BKK: 'กรุงเทพมหานคร'}};
  assert.equal(renderFilterChips({search: '', cohort: 'all', group: '', reason: '', province: ''}, labels), '');
  const html = renderFilterChips({search: 'จุฬา', cohort: 'review', group: 'campus', reason: 'access', province: 'BKK'}, labels);
  assert.deepEqual([...html.matchAll(/data-action="clear-filter" data-id="([a-z]+)"/g)].map(m => m[1]), ['search', 'cohort', 'group', 'reason', 'province', 'all']);
  assert.ok(text(html).includes('ค้นหา “จุฬา”') && text(html).includes('ยังไม่ผ่านเกณฑ์นับ') && text(html).includes('สวนในมหาวิทยาลัย') && text(html).includes('ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้'));
  assert.ok(renderFilterChips({search: '<b>', cohort: 'all'}, labels).includes('&lt;b&gt;'), 'search text is escaped');
});

test('charts: provinces by their total and the type matrix; a cell without a listing is a dash (not in the register yet), never 0', () => {
  const {data, index} = load();
  const m = buildChartModel(filterRows(data.rows), index, data.groups);
  assert.deepEqual(m.areas.slice(0, 2).map(a => [a.id, a.value]), [['BKK', 639], ['NMA', 90]]);
  assert.deepEqual([m.areas.length, m.totalAreas, m.totalRows, m.listed], [20, 77, 2602, 2722]);
  const pass = buildChartModel(filterRows(data.rows, {cohort: 'counted'}), index, data.groups);
  assert.deepEqual([pass.areas.length, pass.totalAreas, pass.totalRows], [12, 12, 607]);
  const matrix = areaMatrix(pass);
  assert.equal(matrix.cells.reduce((s, c) => s + c.value, 0), 607, 'the cells add up to the totals');
  assert.ok(matrix.cells.some(c => c.value === 0), 'some cells hold no listing');
  const src = readText('js/charts.js');
  assert.match(src, /cell\.value > 0 \? `\$\{num\(cell\.value\)\} \$\{unit\.one\}` : 'ยังไม่มีในทะเบียน'/);
  assert.match(src, /— = ยังไม่มีในทะเบียน/);
});

test('breadcrumb follows production: ประเทศไทย › จังหวัด, links without a dataset (production has none of this kind yet)', () => {
  const crumbs = buildBreadcrumb({province: 'BKK'});
  assert.equal(breadcrumbText(crumbs), 'ประเทศไทย › กรุงเทพมหานคร');
  assert.equal(crumbs.at(-1).current, true);
  assert.equal(productionHref(crumbs), 'https://landometer.com/v3/citymeter/BKK');
  assert.ok(renderBreadcrumb(crumbs).includes('aria-current="location"'));
  assert.equal(breadcrumbText(buildBreadcrumb({})), 'ประเทศไทย');
  assert.equal(productionHref(buildBreadcrumb({})), 'https://landometer.com/v3/citymeter');
  assert.equal(PRODUCTION_DATASET, '');
  assert.equal(DATASET, 'park');
  for (const c of crumbs) assert.ok(!/[?&]d=/.test(c.href || ''), 'no dataset in a production link');
});

test('the address: d=park, the province as at=, a listing as e=park:<record id>, the status, the reason and the group as filters; the defaults are not written', () => {
  const codec = createCodec({dataset: DATASET, levels: ['P'], place: {province: 'province'}, items: {park: 'park'}, filters: ['search', 'cohort', 'group', 'reason', 'province']});
  const own = new URLSearchParams({province: 'BKK', park: 'PRK-BMA-03867c39e911', cohort: 'review', group: 'campus', reason: 'access', view: 'mix', areas: 'top'});
  const shared = codec.encode(own);
  assert.equal(shared.get('d'), 'park');
  assert.equal(shared.get('at'), 'BKK');
  assert.equal(shared.get('e'), 'park:PRK-BMA-03867c39e911');
  assert.equal(shared.get('f.cohort'), 'review');
  assert.equal(shared.get('f.group'), 'campus');
  assert.equal(shared.get('f.reason'), 'access');
  assert.equal(shared.get('view'), 'mix');
  assert.equal(shared.get('focus'), 'top', 'the leading province is a choice, written in the address');
  const back = codec.decode(`?${shared}`).own;
  for (const k of ['province', 'park', 'cohort', 'group', 'reason', 'view', 'areas']) assert.equal(back.get(k), own.get(k), k);
  assert.equal(codec.encode(new URLSearchParams()).get('at'), null, 'the country needs no at');
  const app = readText('js/app.js');
  assert.match(app, /if \(v && !\(k === 'cohort' && v === DEFAULT_COHORT\)\) p\.set\(k, v\)/, 'the default status is not written to the address');
  assert.match(app, /else if \(state\.autoFocus\) p\.set\('areas', 'top'\);/, 'the whole country is the default view: a clean address');
  assert.match(app, /const THEME_KEY = 'citymeter-park-theme';/);
});

test('cues: the ten LDS shapes in order; markup is decorative; the open variant marks a position that is not verified', () => {
  assert.deepEqual(CUES, ['circle', 'square', 'triangle', 'diamond', 'cross', 'star', 'hexagon', 'ring', 'dash', 'plus']);
  for (const name of CUES) assert.ok(CUE_PATHS[name].startsWith('M'));
  assert.match(cueMarkup(2), /class="cue-shape category-2".*data-cue="square".*aria-hidden="true"/);
  assert.match(cueMarkup(1, {className: 'is-open'}), /class="cue-shape category-1 is-open"/);
  const css = readText('styles.css');
  assert.match(css, /\.cue-shape\.is-open \{ fill: none; stroke: var\(--pin-fill/);
  assert.match(css, /\.store-pin\.is-unverified \.cue-shape \{ fill: none;/);
  assert.ok(!/\.cue-shape\.is-open[^}]*opacity/.test(css), 'never an opacity on a data colour');
});

test('Google actions: public names and points only, https, the question of the view; Street View only at a selected reference point', () => {
  const p = pick(r => r.cohort === 'counted' && verifiedPoint(r));
  const acts = contextActions({kind: 'park', row: p, area: {place: 'กรุงเทพมหานคร', province: 'กรุงเทพมหานคร'}, point: {lat: p.latitude, lon: p.longitude}}, 'th');
  assert.deepEqual(acts.map(a => a.id), ['ai', 'maps', 'streetview']);
  assert.ok(acts.every(a => a.href.startsWith('https://www.google.com/')));
  assert.equal(acts[2].label, 'Street View ใกล้จุดอ้างอิง', 'the point is inside the park, never an entrance');
  assert.ok(decodeURIComponent(acts[0].href).includes(p.name));
  // A plain Google Search, answered at the top by Google's AI Overview: a link straight into AI Mode (udm=50) stops at
  // Google's “Continue with this search?” from another site.
  const all = [acts, contextActions({kind: 'area', area: {place: 'จังหวัดเชียงใหม่', province: 'เชียงใหม่'}}, 'th'), contextActions({kind: 'overview'}, 'th'),
    contextActions({kind: 'park', row: p, area: {place: 'Bangkok', province: 'กรุงเทพมหานคร'}}, 'en'), contextActions({kind: 'overview'}, 'en')];
  for (const list of all) {
    const ai = list.find(a => a.id === 'ai');
    assert.ok(ai, 'every view asks Google AI');
    assert.match(ai.href, /^https:\/\/www\.google\.com\/search\?q=[^&]+$/, 'a plain search, the question only');
    assert.ok(!/udm=/.test(ai.href), 'never straight into AI Mode');
  }
  assert.ok(!acts.some(a => a.href.includes(p.id)), 'no internal id leaves the page');
  assert.deepEqual(contextActions({kind: 'area', area: {place: 'จังหวัดเชียงใหม่', province: 'เชียงใหม่'}}, 'th').map(a => a.id), ['ai', 'maps']);
  assert.deepEqual(contextActions({kind: 'park', row: p, area: {place: 'กรุงเทพมหานคร', province: 'กรุงเทพมหานคร'}, point: null}, 'th').map(a => a.id), ['ai', 'maps'], 'no Street View without a selected point');
  assert.ok(actionBar({kind: 'overview'}).includes('rel="noopener noreferrer"'));
  assert.equal(actionBar({kind: 'nothing'}), '');
});
