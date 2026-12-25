/**
 * Reading panel views as HTML strings. Pure: no DOM access, no map.
 *
 * Every actionable element carries data-action (+ data-id / data-value); the app binds one delegated handler.
 * Actions: select-area · select-park · filter-group · filter-reason · set-cohort · back · explore-top · clear-focus ·
 * open-charts · open-table · clear-filter · leave-area.
 *
 * Copy (the family's rule, carried over from CityMETER · Hospital): short Thai in the words of the people planning
 * green space or screening an area (PRODUCT_STATEMENT §2.1: รายการ ประเภท จังหวัด ผ่านเกณฑ์นับ รอตรวจ จุดอ้างอิง
 * ตำแหน่งยังไม่ยืนยัน); pictograms and small bar charts carry what a sentence used to. Exactness comes from the names
 * themselves — “รายการในทะเบียนวิจัย”, “ผ่านเกณฑ์นับ”, “รอตรวจ” with its reason, “ไม่รวมในยอดพื้นที่”, a rank “จาก N”,
 * the numerator and denominator of every share (visible, or in the tile's title and accessible name) — and from one
 * provenance line per view: dataset · source · date · boundary, then “วิธีนับ” (DATA_METHOD.md, where the method and
 * its limits live).
 *
 * What the page shows, at the owner's request: every listing of the research register, the ones it has not finished
 * checking too. So the headline always gives the register's two numbers side by side — listings · listings that pass
 * its count rule — and never reads as a number of parks in Thailand; every listing carries its status and the reason;
 * an area total adds a listing once and never a part, a possible part or project, a second listing or a place that is
 * not a park (they stay in the lists with that label). A province without a listing of the reading is not covered yet
 * (“ยังไม่มี…”), never 0. A point is a reference point the register selected or a position not verified, never an
 * entrance. Sources, ids and every reason sit in one closed <details>.
 */
import {LANG} from './shell/i18n.js';
import {productionLink, provinceByCode, hasPoint, verifiedPoint, subName, statusOf, pointWord, ENGLISH_NAME, STATUS, POINT_WORDS} from './model.js';
import {areaWord} from './areas.js';
import {cueMarkup} from './cues.js';
import {actionBar} from './ask.js';
import {esc, num, pct, nw, pic, heading, thaiDate, dayText} from './html.js';
import {offerSection, citySource} from './offer.js';
import {firstPicture, sizeSection, unknownNote, parkShapeSection, parkQualitySection, sizeChip, programmeChip, groundsSource, peopleSource} from './facts-panel.js';

export {esc, num, pct, heading, thaiDate};
const safeURL = value => { try { const u = new URL(value); return u.protocol === 'https:' && !/(^|\.)github(usercontent)?\.com$/.test(u.hostname) ? u.href : ''; } catch { return ''; } };
const hostOf = value => { try { return new URL(value).hostname.replace(/^www\./, ''); } catch { return ''; } };
/** The method and its limits (one link at the end of every provenance line). */
export const METHOD_URL = 'DATA_METHOD.md';

export function link(url, label, cls = 'source-link') {
  const u = safeURL(url);
  return u ? `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener">${esc(label)}</a>` : '';
}

/** The line under a park's name (model.js#subName): its English name where a source gives one, labelled. */
export function subLine(r, cls, tag = 'p') {
  const sub = subName(r);
  if (!sub) return '';
  return `<${tag} class="${cls} recorded-name"><span class="recorded-label">${ENGLISH_NAME}</span> <span lang="en">${esc(sub)}</span></${tag}>`;
}

/** “13 พ.ย. – 25 ธ.ค. 2569”: the days between which the register checked its rows; one day when they are the same. */
export function thaiDateRange(from, to) {
  const a = thaiDate(from), b = thaiDate(to);
  if (!a || !b || a === b) return b || a;
  return String(from).slice(0, 4) === String(to).slice(0, 4) ? `${a.replace(/ \d{4}$/, '')} – ${b}` : `${a} – ${b}`;
}
/** "เปิดให้ใช้ 3 ก.ย. 2568" · "เปิดให้ใช้ปี 2523" — the first public opening at the precision the source gives. */
export const openedText = value => (/^\d{4}-\d{2}-\d{2}$/.test(value || '') ? `เปิดให้ใช้ ${thaiDate(value)}` : /^\d{4}$/.test(value || '') ? `เปิดให้ใช้ปี ${Number(value) + 543}` : '');

/** Metric tile with a decorative pictogram; value may be a preformatted string. `detail` (numerator and denominator)
 *  is the tile's title and part of its accessible text. */
export function metricTile(value, label, kind = '', detail = '') {
  const shown = typeof value === 'string' ? value : num(value);
  return `<div class="metric${kind ? ` metric-${kind}` : ''}"${detail ? ` title="${esc(detail)}"` : ''}>${pic(kind || 'plain', 'metric-symbol')}<strong class="data-number">${esc(shown)}</strong><span>${esc(label)}</span>${detail ? `<span class="sr-only">${esc(detail)}</span>` : ''}</div>`;
}

const provinceName = code => provinceByCode(code)?.th || code || '';
/** "กรุงเทพมหานคร" / "จังหวัดเชียงใหม่". */
const placeName = a => (a ? `${areaWord(a.id)}${a.name}` : '');
/** The district the source declares, with its word: "เขตจตุจักร" / "อำเภอเมืองนครราชสีมา", on the English page its
 *  English name ("Chatuchak"); '' when the source gives none. */
export const districtText = r => (LANG === 'en' && r?.districtEn ? r.districtEn : r?.district ? `${r.province === 'BKK' ? 'เขต' : 'อำเภอ'}${r.district}` : '');
const valueText = (v, unit) => nw(`<strong class="data-number">${num(v)}</strong> ${esc(unit.one)}`);
const UNIT = 'รายการ';

/**
 * What ties a listing to another one, in words: “ส่วนประกอบของ สวนเสรีไทย”, “รายการซ้ำของ สวนเสรี”. The name is the
 * related listing's (the master's own record id) or, without one, the parent's name as the source writes it; '' when
 * the master names neither.
 */
export function relatedText(r) {
  const name = r?.related?.name || r?.parentName || '';
  if (!name || !r?.role || r.role.total) return '';
  return `${r.role.id === 'duplicate' ? 'รายการซ้ำของ' : 'ส่วนประกอบของ'} ${name}`;
}

/**
 * The status of a listing in words, most important first:
 *   “ผ่านเกณฑ์นับ” · “รอตรวจ · <reason>” (+ “ไม่รวมในยอดพื้นที่” when an area total does not add it)
 *   · “ไม่นับเพิ่ม · <what the master settled>”.
 */
export function statusParts(r) {
  const s = statusOf(r);
  if (s.id === 'pass') return [s.word];
  if (s.id === 'settled') return [s.word, relatedText(r) || s.why];
  return [s.word, s.why, r.total ? '' : STATUS.outOfTotals].filter(Boolean);
}
export const statusLine = r => statusParts(r).join(' · ');

/**
 * The provenance line every view that shows numbers ends with: dataset · source · date · boundary (each part in
 * `data-prov`, its word for screen readers), then the method link. The point sources and the trend files' source join
 * the source part when the view shows them; the date part says when the register checked its evidence (`checked`: the
 * day of the one listing on view; otherwise the first and the last day of its rounds) and when its export was read.
 */
export function provenance(ctx = {}, boundary = '', {points = false, official = false, unverified = false, trend = '', checked = '', pointRead = '', grounds = false, city = false, people = ''} = {}) {
  const meta = ctx.meta || {};
  const sources = ['ทะเบียนวิจัย CityMETER Park', 'data.go.th · กทม. · หน่วยงานที่ดูแลสวน',
    points ? `จุดอ้างอิง OpenStreetMap ${pointRead ? thaiDate(pointRead) : thaiDateRange(meta.points?.reference?.readFrom || '', meta.points?.reference?.readOn || '')}`.trim() : '',
    official ? `จุดตามแผนที่สวน 15 นาทีของ กทม. ${pointRead ? thaiDate(pointRead) : thaiDateRange(meta.points?.official?.readFrom || '', meta.points?.official?.readOn || '')}`.trim() : '',
    unverified ? `พิกัดตามแหล่ง ${thaiDate(meta.points?.source?.snapshot || '')}`.trim() : '',
    // Outlines, what the map holds inside them and the parks on the map beside the register: the day of the map data.
    grounds ? groundsSource(meta) : '',
    // What a park has by Bangkok's own page: the day it was read.
    city ? citySource(meta) : '',
    // The people a known size is divided by: the month of the civil register's figure.
    people ? peopleSource(people) : '',
    // Children aged 0–14 in the area: Administrative Area's files name their source and the day they were read.
    trend].filter(Boolean);
  const read = meta.master?.exportedOn ? `<span class="prov-read"> · อ่านทะเบียน ${esc(thaiDate(meta.master.exportedOn))}</span>` : '';
  return `<p class="hint panel-foot provenance"><span class="prov-part" data-prov="dataset">${pic('dataset')}<span class="sr-only">ชุดข้อมูล </span>CityMETER Park</span> <span class="prov-part" data-prov="source"><span class="sr-only">แหล่ง</span>จาก ${esc(sources.join(' · '))}</span><span class="prov-part" data-prov="date"><span class="prov-keep">${pic('date')}<span class="sr-only">ตรวจ </span>${esc(checked ? thaiDate(checked) : thaiDateRange(meta.checkedFrom || meta.checkedOn || '', meta.checkedOn || ''))}</span>${read}</span><span class="prov-part" data-prov="boundary"><span class="prov-keep">${pic('area')}<span class="sr-only">ขอบเขต </span>${esc(boundary)}</span></span><span class="prov-part prov-method"><a href="${METHOD_URL}" target="_blank" rel="noopener">วิธีนับ</a></span></p>`;
}

/**
 * Children aged 0–14 in the area: the reading js/trend-view.js composed for this place, under a heading that says it is
 * the area's context. Nothing when the files are not in yet or hold no month for the place.
 */
export const trendSection = ctx => (ctx?.trend?.html
  ? `<section class="panel-section trend-section" id="ctx-trend"><div class="section-heading">${heading('child', 'บริบทพื้นที่: เด็กอายุ 0–14 ปี')}<span class="hint">คน · ทะเบียนราษฎร</span></div>${ctx.trend.html}</section>`
  : '');
const trendOf = ctx => (ctx?.trend?.html ? ctx.trend.source : '');

/* ---------- shared fragments ---------- */

/** Bars per group in the group's series colour + shape cue; value = the listings of the reading. */
function groupBars(byGroup, unit) {
  const list = byGroup.filter(g => g.count > 0).sort((a, b) => b.count - a.count || a.index - b.index);
  if (!list.length) return `<p class="hint">ไม่มี${esc(unit.subject)}</p>`;
  const max = Math.max(1, ...list.map(g => g.count));
  return `<ul class="mix-list" aria-label="ประเภทสวน (${esc(unit.one)})">${list.map(g => `
    <li><button type="button" class="mix-row" data-action="filter-group" data-value="${esc(g.id)}" title="ดูเฉพาะ${esc(g.th)}"><span class="mix-label">${cueMarkup(g.series)}${esc(g.th)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill category-${g.series}" style="width:${Math.max(3, Math.round((g.count / max) * 100))}%"></span></span>
      <span class="mix-value data-number">${num(g.count)}</span></button></li>`).join('')}</ul>`;
}

/**
 * Bars per reason a listing does not pass the count rule (one neutral fill: a reason is not a map category). Each bar
 * filters the page to the listings that wait for that reason.
 */
function reasonBars(reasons) {
  const list = reasons.filter(x => x.count > 0).sort((a, b) => b.count - a.count || a.index - b.index);
  if (!list.length) return '';
  const max = Math.max(1, ...list.map(x => x.count));
  return `<ul class="mix-list reason-list" aria-label="เหตุผลที่ยังไม่ผ่านเกณฑ์นับ (${UNIT})">${list.map(x => `
    <li><button type="button" class="mix-row" data-action="filter-reason" data-value="${esc(x.id)}" title="ดูเฉพาะ${esc(x.th)}"><span class="mix-label">${esc(x.th)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill size-fill" style="width:${Math.max(3, Math.round((x.count / max) * 100))}%"></span></span>
      <span class="mix-value data-number">${num(x.count)}</span></button></li>`).join('')}</ul>`;
}
const reasonSection = reasons => { const bars = reasonBars(reasons); return bars ? `<section class="panel-section reason-section"><div class="section-heading">${heading('dataset', 'เหตุผลที่ยังไม่ผ่านเกณฑ์นับ')}<span class="hint">${UNIT}</span></div>${bars}</section>` : ''; };

/** Under a listing's name: where its source places it and its status with the reason (its position is said on the map, in the table and in its own panel). */
function rowMeta(r, {showArea = false} = {}) {
  return [showArea ? provinceName(r.province) : '', districtText(r), ...statusParts(r)].filter(Boolean).join(' · ');
}

/**
 * Listings: the group's cue + name, then where the source places it and its status. A part or a second listing that
 * stands right under the listing the master ties it to is set in (`is-part`).
 */
export function parkList(rows, opts = {}) {
  const shown = new Set(rows.map(r => r.id));
  return `<ul class="outlet-list">${rows.map(r => `<li${r.related && shown.has(r.related.id) ? ' class="is-part"' : ''}><button type="button" class="brand-row" data-action="select-park" data-id="${esc(r.id)}">${cueMarkup(r.series, {className: 'row-cue'})}<span class="row-text"><strong>${esc(r.name || 'ไม่มีชื่อ')}</strong>${subLine(r, 'row-branch', 'span')}<span class="row-meta">${esc(rowMeta(r, opts))}</span></span></button></li>`).join('')}</ul>`;
}

/** "ดูทั้งหมด 193 รายการ" under a shortened list. */
const moreButton = (count, unit) => `<p class="list-more"><button type="button" class="link-button" data-action="open-table">ดูทั้งหมด ${num(count)} ${esc(unit.one)}</button></p>`;

/** What an area total leaves out of a selection, in one line ('' when it adds every listing shown). */
const totalsNote = (count, extra) => (extra > 0
  ? `<p class="hint totals-note">ยอดพื้นที่ ${nw(`${num(count)} ${UNIT}`)} · อีก ${nw(`${num(extra)} ${UNIT}`)} เป็นหรืออาจเป็นส่วนประกอบของสวนอื่น รายการซ้ำ หรือไม่ใช่สวน แสดงในรายชื่อ ไม่รวมในยอด</p>` : '');

/** Provinces ranked by the measure, bars in the map's 41-sample ramp colour (classOf); the rest fold behind one line. */
function areaRanking(list, classOf, unit, {title, note = '', limit = 10, id = 'rank-title', foot = ''} = {}) {
  const ranked = list.filter(a => a.value > 0);
  const top = ranked.slice(0, limit), rest = ranked.slice(limit);
  if (!top.length) return '';
  const max = Math.max(1, ...top.map(a => a.value));
  const more = a => `<li><button type="button" class="province-row" data-action="select-area" data-id="${esc(a.id)}" aria-label="${esc(a.name)} ${num(a.value)} ${esc(unit.one)} กดเพื่อดูจังหวัด"><i class="province-swatch" style="background:${esc(classOf(a))}" aria-hidden="true"></i><span class="province-name">${esc(a.name)}</span><span class="province-count data-number">${num(a.value)}<small>${esc(unit.one)}</small></span></button></li>`;
  return `<section class="panel-section" aria-labelledby="${esc(id)}">
    <div class="section-heading">${heading('province', title, id)}<span class="hint">${esc(note)}</span></div>
    <ol class="rank-list">${top.map((a, i) => `<li><button type="button" class="rank-row" data-action="select-area" data-id="${esc(a.id)}" aria-label="อันดับ ${i + 1} ${esc(a.name)} ${num(a.value)} ${esc(unit.one)}">
        <span class="rank-index data-number" aria-hidden="true">${i + 1}</span>
        <span class="rank-name">${esc(a.name)}</span>
        <span class="rank-track" aria-hidden="true"><span class="rank-fill" style="width:${Math.max(3, Math.round((a.value / max) * 100))}%;background:${esc(classOf(a))}"></span></span>
        <span class="rank-value data-number" aria-hidden="true">${num(a.value)}</span></button></li>`).join('')}</ol>
    ${rest.length ? `<details class="more-provinces"><summary>อีก ${num(rest.length)} จังหวัด</summary><ul class="province-list">${rest.map(more).join('')}</ul></details>` : ''}
    ${foot}
  </section>`;
}

/* ---------- Overview ---------- */

const areaLink = a => `<button type="button" class="link-button" data-action="select-area" data-id="${esc(a.id)}">${esc(a.name)}</button>`;

/** The next province(s) by the measure after the focus — every province tied at that value. */
function nextText(insight, unit) {
  const o = insight.next;
  if (!o) return '';
  const tied = o.tied || [o];
  if (tied.length === 1) return ` · รองลงมา ${areaLink(tied[0])} ${valueText(o.value, unit)}`;
  const shown = tied.slice(0, 3), rest = tied.length - shown.length;
  return ` · รองลงมา (เท่ากัน ${num(tied.length)} จังหวัด) ${shown.map(areaLink).join(' · ')}${rest ? ` +${num(rest)}` : ''} ${valueText(o.value, unit)}`;
}

/**
 * The first finding of the area totals: the province with the most listings of the reading, with numerator and
 * denominator (js/area-insight.js). '' when the selection has no listing an area total adds.
 */
function provinceLine(insight, unit) {
  const lead = pic('rank');
  if (insight.single) return `<p class="aha-secondary">${lead}ทั้ง ${valueText(insight.single.value, unit)} อยู่ใน${areaLink(insight.single)}จังหวัดเดียว</p>`;
  if (!insight.areas.length && insight.spread) return `<p class="aha-secondary">${lead}${nw(`${num(insight.spread.areas)} จังหวัด`)} มีรายการมากที่สุดเท่ากัน จังหวัดละ ${valueText(insight.spread.value, unit)}</p>`;
  if (!insight.areas.length) return '';
  return `<p class="aha-secondary">${lead}จังหวัดที่มีรายการมากที่สุด: ${insight.areas.map(areaLink).join(' · ')} ${nw(`<strong class="data-number">${num(insight.value)}</strong> จาก ${num(insight.total)} ${esc(unit.one)}`)} (${pct(insight.value, insight.total)})${nextText(insight, unit)}</p>`;
}

/**
 * The register's two numbers, side by side (the headline of every overview): listings in the research register under
 * the search and type filters · listings of them that pass its count rule.
 */
export function headlinePair(register) {
  return `<h2 class="aha-pair"><span class="aha-figure"><span class="aha-number data-number">${num(register.listed)}</span><span class="aha-headline">รายการในทะเบียนวิจัย</span></span><span class="aha-figure"><span class="aha-number data-number">${num(register.counted)}</span><span class="aha-headline">ผ่านเกณฑ์นับ</span></span></h2>`;
}

/**
 * focusMode: 'auto' (the leading province) · 'explicit' (user-chosen) · 'none' (every province).
 * register: {listed, counted, review} — the listings under the search and type filters whatever the status on view
 * (the headline's two numbers).
 */
export function renderOverview({insight, summary, overview, focusMode = 'auto', classOf = () => 'var(--scale-count-3)', register = null, ctx = {}}) {
  const unit = ctx.unit;
  const reg = register || {listed: overview.listed, counted: overview.counted, review: overview.review};
  const count = insight.areas.length;
  const compare = '<button type="button" data-action="open-charts" class="btn quiet">เปรียบเทียบพื้นที่</button>';
  const narrowed = unit.cohort !== 'all' || ctx.reason;
  let aha;
  if (!overview.listed && focusMode !== 'explicit') {
    aha = `<section class="aha" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบ</p><h2>ไม่พบ${esc(unit.subject)}ตามตัวกรองนี้</h2>
      ${reg.listed ? `<p class="aha-copy">ทะเบียนวิจัยมี ${nw(`<strong class="data-number">${num(reg.listed)}</strong> ${UNIT}`)} ตามคำค้นและประเภทนี้ · <span class="aha-rest">ผ่านเกณฑ์นับ</span> ${nw(`<strong class="data-number">${num(reg.counted)}</strong> ${UNIT}`)}</p>` : ''}
      <div class="aha-actions"><button type="button" data-action="clear-filter" data-id="all" class="btn">ล้างตัวกรอง</button></div></section>`;
  } else if (focusMode === 'explicit') {
    aha = `<section class="aha is-focused" aria-label="ข้อค้นพบ"><p class="eyebrow">โฟกัส ${num(count)} จังหวัด</p>
      <h2>${insight.areas.map(a => esc(a.name)).join(' · ')}</h2>
      <p class="aha-copy">${valueText(insight.value, unit)}</p>
      <div class="aha-actions"><button type="button" data-action="clear-focus" class="btn">ดูทุกพื้นที่</button>${compare}</div></section>`;
  } else {
    // What the reading on view holds, under the two numbers: the status or the reason the reader chose, else the listings
    // that do not pass yet with the reason most of them wait for.
    const top = [...overview.reasons].sort((a, b) => b.count - a.count || a.index - b.index)[0];
    const copy = narrowed
      ? `<p class="aha-copy">กำลังดู${esc(ctx.reason?.th || unit.subject)} ${valueText(overview.listed, unit)}</p>`
      : reg.review ? `<p class="aha-copy">อีก ${valueText(reg.review, unit)} <span class="aha-rest">ยังไม่ผ่านเกณฑ์นับ</span>${top?.count ? ` · มากที่สุด ${esc(top.th)} ${valueText(top.count, unit)}` : ''}</p>` : '';
    const offTotals = overview.listed && !overview.count ? `<p class="aha-secondary">ทั้ง ${nw(`${num(overview.listed)} ${UNIT}`)} ไม่รวมในยอดพื้นที่ (เป็นหรืออาจเป็นส่วนประกอบของสวนอื่น รายการซ้ำ หรือไม่ใช่สวน) · ดูได้ในรายชื่อ</p>` : '';
    const focus = !count ? '' : focusMode === 'auto'
      ? '<button type="button" data-action="clear-focus" class="btn">ดูทุกพื้นที่</button>'
      : `<button type="button" data-action="explore-top" class="btn primary">โฟกัส${count === 1 ? esc(insight.areas[0].name) : ` ${num(count)} จังหวัดนี้`}</button>`;
    const status = unit.cohort === 'all' && !ctx.reason && reg.counted
      ? '<button type="button" data-action="set-cohort" data-value="counted" class="btn quiet">ดูที่ผ่านเกณฑ์นับ</button>'
      : narrowed ? '<button type="button" data-action="set-cohort" data-value="all" class="btn quiet">ดูทุกรายการ</button>' : '';
    aha = `<section class="aha${focusMode === 'auto' && count ? ' is-auto' : ''}" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบ</p>
      ${headlinePair(reg)}
      ${firstPicture(ctx.picture || {})}
      ${copy}
      ${provinceLine(insight, unit)}${offTotals}
      <div class="aha-actions">${focus}${status}${overview.count ? compare : '<button type="button" data-action="open-table" class="btn quiet">ดูรายชื่อ</button>'}</div></section>`;
  }
  const pointDetail = overview.listed ? `จุดอ้างอิง ${num(overview.reference)} · จุดตามแผนที่ทางการ ${num(overview.official)} · ตำแหน่งยังไม่ยืนยัน ${num(overview.unverified)} · ไม่มีหมุด ${num(overview.listed - overview.points)} ${UNIT}` : '';
  const metrics = `<section class="metrics" aria-label="ตัวเลขรวมของข้อมูลที่เลือก">
    ${metricTile(overview.listed || '—', unit.one, 'park', overview.listed ? `${unit.subject} ${num(overview.listed)} ${unit.one}` : `ไม่พบ${unit.subject}ตามตัวกรองนี้`)}
    ${metricTile(overview.listed ? overview.counted : '—', 'ผ่านเกณฑ์นับ', 'quality', overview.listed ? `ผ่านเกณฑ์นับ ${num(overview.counted)} จาก ${num(overview.listed)} ${unit.one}` : '')}
    ${metricTile(overview.listed ? summary.provinces : '—', 'จังหวัด', 'province')}
    ${metricTile(overview.listed ? overview.points : '—', 'มีหมุด', 'maps', pointDetail)}
  </section>`;
  const ranked = overview.ranking.filter(a => a.value > 0).length;
  const ranking = areaRanking(overview.ranking, classOf, unit, {title: 'จังหวัดที่มีรายการมากที่สุด', note: `${num(ranked)} จังหวัด`, foot: totalsNote(overview.count, overview.extra)});
  const mix = overview.listed ? `<section class="panel-section"><div class="section-heading">${heading('segment', 'ประเภท')}<span class="hint">${esc(unit.one)}</span></div>${groupBars(overview.mix.byGroup, unit)}</section>` : '';
  const picture = ctx.picture || {};
  const size = overview.listed ? sizeSection(picture.size, ctx.meta?.size?.classes, {where: picture.where}) : '';
  return `${unknownNote(ctx.unknown)}${aha}${metrics}${size}${offerSection(picture.offer)}${reasonSection(overview.reasons)}${ranking}${mix}${trendSection(ctx)}${actionBar({kind: 'overview'})}${provenance(ctx, `ประเทศไทย · ${num(ctx.index?.areas?.length || 77)} จังหวัด`, {points: overview.reference > 0, official: overview.official > 0, unverified: overview.unverified > 0, trend: trendOf(ctx),
    grounds: Boolean(picture.size?.outline || picture.mapParks != null), city: Boolean(picture.offer?.city), people: picture.capacity ? picture.capacity.month : ''})}`;
}

/* ---------- Empty selections (EVID-05) ---------- */

/**
 * no_data: the master is a research register, not a census — a province without a listing of the reading is not covered
 * yet, never a zero. The note says so in the reading's own words and offers what the other status holds there.
 */
function selectionNote(p, place, ctx) {
  if (p.coverageState !== 'no_data') return '';
  const unit = ctx.unit;
  const other = unit.cohort === 'all' || !p.elsewhere ? ''
    : `<span>${unit.cohort === 'counted' ? 'มีรายการที่ยังไม่ผ่านเกณฑ์นับ' : 'มีรายการที่ผ่านเกณฑ์นับ'} <strong class="data-number">${num(p.elsewhere)}</strong> ${UNIT}</span><button type="button" class="btn quiet" data-action="set-cohort" data-value="all">ดูทุกรายการ</button>`;
  const elsewhere = !other && p.scopeListed > 0
    ? `<span>พบในจังหวัดอื่น <strong class="data-number">${num(p.scopeListed)}</strong> ${esc(unit.one)}</span><button type="button" class="btn quiet" data-action="leave-area">ดูจังหวัดที่พบ</button>` : '';
  return `<div class="empty-note" role="note"><strong>ยังไม่มี${esc(unit.subject)}ใน${esc(place)}${ctx.filtered ? 'ตามตัวกรองนี้' : ''}</strong>${other}${elsewhere}</div>`;
}

/* ---------- Province (จังหวัด) ---------- */

export function renderArea(p, classOf, ctx = {}) {
  if (!p) return '';
  const unit = ctx.unit, a = p.area;
  const place = placeName(a);
  const rank = p.rank ? `<p class="rank-line">${pic('rank')}อันดับ ${num(p.rank)} จาก ${num(p.rankOf)} จังหวัด</p>` : '';
  const listLimit = 30;
  const share = p.count && p.scopeCount ? pct(p.value, p.scopeCount) : '—';
  const shareDetail = p.count && p.scopeCount ? `${num(p.value)} จาก ${num(p.scopeCount)} ${unit.one}` : '';
  // A province the reading does not cover yet shows “—”, never 0: the register is not a census (EVID-05 no_data).
  const none = `ยังไม่มี${unit.subject}ใน${place}`;
  const totalDetail = !p.listed ? none : `ยอดพื้นที่ ${num(p.count)} ${unit.one}${p.extra ? ` · อีก ${num(p.extra)} ${unit.one}แสดงในรายชื่อ ไม่รวมในยอด` : ''}`;
  // Beside the total: how many pass the count rule; under one status, what the other status holds here.
  const second = unit.cohort === 'all'
    ? metricTile(p.listed ? p.counted : '—', 'ผ่านเกณฑ์นับ', 'quality', p.listed ? `ผ่านเกณฑ์นับ ${num(p.counted)} จาก ${num(p.listed)} ${unit.one}ใน${place}` : '')
    : metricTile(p.listed || p.elsewhere ? p.elsewhere : '—', unit.cohort === 'counted' ? 'ยังไม่ผ่านเกณฑ์นับ' : 'ผ่านเกณฑ์นับ', unit.cohort === 'counted' ? 'dataset' : 'quality',
      p.elsewhere ? `${unit.cohort === 'counted' ? 'รายการที่ยังไม่ผ่านเกณฑ์นับ' : 'รายการที่ผ่านเกณฑ์นับ'}ใน${place} ${num(p.elsewhere)} ${UNIT}` : '');
  const pointDetail = p.listed ? `จุดอ้างอิง ${num(p.reference)} · จุดตามแผนที่ทางการ ${num(p.official)} · ตำแหน่งยังไม่ยืนยัน ${num(p.unverified)} · ไม่มีหมุด ${num(p.listed - p.points)} ${UNIT}` : '';
  const head = `<section class="detail-head">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <p class="eyebrow">จังหวัด</p>
      <h2>${esc(a.name)}</h2>${LANG === 'en' ? `<p class="subtle" lang="th" translate="no">${esc(a.name)}</p>` : a.nameEn ? `<p class="subtle">${esc(a.nameEn)}</p>` : ''}
      ${rank}
      ${p.listed ? `<div class="aha area-picture" aria-label="ข้อค้นพบ">${headlinePair({listed: ctx.register?.listed ?? p.listed, counted: ctx.register?.counted ?? p.counted})}${firstPicture(ctx.picture || {})}</div>` : ''}
      <div class="metrics compact">${metricTile(p.listed ? p.count : '—', unit.one, 'park', totalDetail)}${second}${metricTile(share, 'ของยอดทั้งประเทศ', 'rank', shareDetail)}${metricTile(p.listed ? p.points : '—', 'มีหมุด', 'maps', pointDetail)}</div>
      ${selectionNote(p, place, ctx)}${unknownNote(ctx.unknown)}
      ${actionBar({kind: 'area', area: {place, province: a.name}})}
      <div class="detail-actions">${p.listed ? '<button type="button" class="btn" data-action="open-table">ดูรายชื่อ</button><button type="button" class="btn quiet" data-action="open-charts">เปรียบเทียบพื้นที่</button>' : ''}${link(productionLink({province: a.id}), 'ดูใน CityMETER', 'btn quiet source-link')}</div>
    </section>
`;
  if (!p.listed) return `${head}${trendSection(ctx)}${provenance(ctx, place, {trend: trendOf(ctx)})}`;
  const picture = ctx.picture || {};
  // `ctx.levels`: the districts of the province and, where the page has one, the table of ground per person (js/level-panel.js).
  return `${head}    ${ctx.levels || ''}
    ${sizeSection(picture.size, ctx.meta?.size?.classes)}
    ${offerSection(picture.offer)}
    ${reasonSection(p.reasons)}
    <section class="panel-section"><div class="section-heading">${heading('segment', 'ประเภท')}<span class="hint">${esc(unit.one)}</span></div>${groupBars(p.byGroup, unit)}</section>
    <section class="panel-section"><div class="section-heading">${heading('park', unit.rows)}<span class="hint">${num(p.listed)} ${esc(unit.one)}</span></div>${parkList(p.rows.slice(0, listLimit))}
      ${p.listed > listLimit ? moreButton(p.listed, unit) : ''}${totalsNote(p.count, p.extra)}</section>
    ${trendSection(ctx)}
    ${provenance(ctx, place, {points: p.reference > 0, official: p.official > 0, unverified: p.unverified > 0, trend: trendOf(ctx),
      grounds: Boolean(picture.size?.outline || picture.mapParks != null), city: Boolean(picture.offer?.city), people: picture.capacity ? picture.capacity.month : ''})}`;
}

/* ---------- A listing ---------- */

/**
 * A source whose link is not published because the address of that page carries a contact detail (a telephone number, an
 * e-mail address, a LINE account or a personal account): the site's name and the reason, never the link.
 */
export function withheldSites(sites = []) {
  if (!sites?.length) return '';
  const names = [...new Set(sites.filter(Boolean))].map(s => `<span class="source-site" translate="no">${esc(s)}</span>`).join(' · ');
  return `${names ? `${names}<br><span class="hint">ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง</span><br>` : ''}<span class="hint">ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ</span>`;
}

/** The pictogram of what the source says about the park's operation. */
const OPERATING_PIC = Object.freeze({dated: 'date', listed: 'dataset', historical: 'dataset', redeveloped: 'construction', project: 'construction'});

export function renderPark(d, ctx = {}) {
  if (!d) return '';
  const r = d.row, meta = ctx.meta || {};
  const prov = provinceName(r.province), place = d.area ? placeName(d.area) : prov;
  const status = statusOf(r);
  const verified = verifiedPoint(r), placed = hasPoint(r);
  const coords = placed ? `${r.latitude.toFixed(6)}, ${r.longitude.toFixed(6)}` : '';
  const district = districtText(r);
  const stateChip = status.id === 'pass'
    ? `<span class="fact-chip" title="สวนหลักที่มีหลักฐานการใช้สาธารณะ ตามเกณฑ์นับของทะเบียนวิจัย">${pic('quality')}${esc(status.word)}</span>`
    : `<span class="fact-chip is-quiet" title="${status.id === 'settled' ? 'ทะเบียนวิจัยตรวจแล้วว่าไม่นับเป็นสวนเพิ่ม' : 'ทะเบียนวิจัยยังตรวจไม่เสร็จ'}">${esc(statusParts(r).slice(0, r.related ? 1 : 2).join(' · '))}</span>`;
  const totalChip = r.total || status.id === 'settled' ? '' : `<span class="fact-chip is-quiet" title="ยอดของจังหวัดไม่บวกรายการนี้ จนกว่าทะเบียนวิจัยจะตรวจว่าเป็นสวนแยกแห่ง">${esc(STATUS.outOfTotals)}</span>`;
  const relatedChip = r.related ? `<button type="button" class="fact-chip" data-action="select-park" data-id="${esc(r.related.id)}" title="เปิดรายการที่ทะเบียนวิจัยผูกไว้">${pic('park')}${esc(relatedText(r))}</button>` : '';
  const areaChip = `<button type="button" class="fact-chip" data-action="select-area" data-id="${esc(r.province)}" title="จังหวัดตามที่แหล่งระบุ · ดูทั้งจังหวัด">${pic('province')}${esc(prov)}</button>`;
  const districtChip = district ? `<span class="fact-chip" title="เขต/อำเภอตามที่แหล่งระบุ">${pic('area')}${esc(district)}</span>` : '';
  const accessChip = r.access ? (r.access.id === 'unknown'
    ? `<span class="fact-chip is-quiet" title="การเข้าใช้ตามที่แหล่งระบุ">${esc(r.access.th)}</span>`
    : `<span class="fact-chip" title="การเข้าใช้ตามที่แหล่งระบุ">${pic('people')}${esc(r.access.th)}</span>`) : '';
  const operatingChip = r.operating ? `<span class="fact-chip" title="สถานะตามที่แหล่งระบุ">${pic(OPERATING_PIC[r.operating.id] || 'dataset')}${esc(r.operating.th)}</span>` : '';
  const opened = openedText(r.opened);
  const openedChip = opened ? `<span class="fact-chip" title="วันเปิดให้ใช้ครั้งแรกตามที่แหล่งระบุ">${pic('date')}${nw(esc(opened))}</span>` : '';
  const isOfficial = r.point === 'official';
  const pointChip = isOfficial
    ? `<span class="fact-chip" title="จุดที่แผนที่สวน 15 นาทีของกรุงเทพมหานครให้ไว้ ทะเบียนวิจัยตรวจแล้วว่าอยู่ในเขตที่ระบุ ไม่ใช่ทางเข้า">${pic('maps')}${esc(pointWord(r))}</span>`
    : verified ? `<span class="fact-chip" title="จุดอ้างอิงในพื้นที่สวนตาม OpenStreetMap ไม่ใช่ทางเข้า">${pic('maps')}${esc(pointWord(r))}</span>`
    : placed ? `<span class="fact-chip is-quiet" title="พิกัดตามที่แหล่งระบุ ทะเบียนวิจัยยังไม่ได้ตรวจ ไม่ใช่ทางเข้า">${pic('maps')}${esc(pointWord(r))}</span>`
      : `<span class="fact-chip is-quiet">${esc(pointWord(r))}</span>`;
  const credit = meta.points?.reference?.credit || null;
  const point = isOfficial
    ? `<span class="data-number">${esc(coords)}</span><br><span class="hint">จุดตามแผนที่สวน 15 นาทีของกรุงเทพมหานคร${r.pointRef ? ` · ${link(r.pointRef, hostOf(r.pointRef))}` : ''}${r.pointReadOn ? ` · ${nw(esc(thaiDate(r.pointReadOn)))}` : ''}</span>`
    : verified
    ? `<span class="data-number">${esc(coords)}</span><br><span class="hint">จุดอ้างอิงในพื้นที่สวน${r.pointRef ? ` · ${link(r.pointRef, 'OpenStreetMap')}` : ' · OpenStreetMap'}${credit?.url ? ` · ${link(credit.url, credit.text)}` : ''}${r.pointReadOn ? ` · ${nw(esc(thaiDate(r.pointReadOn)))}` : ''}</span>`
    : placed ? `<span class="data-number">${esc(coords)}</span><br><span class="hint">${esc(POINT_WORDS.source)} · พิกัดตามที่แหล่งระบุ · ${meta.points?.source?.snapshot ? `${nw(`ข้อมูลแหล่ง ${esc(thaiDate(meta.points.source.snapshot))}`)} · ` : ''}ทะเบียนวิจัยยังไม่ได้ตรวจ</span>`
      : '<span>ไม่มีหมุด · อยู่ในจังหวัดตามที่แหล่งระบุ</span>';
  const sources = [r.sources.map(u => link(u, hostOf(u))).filter(Boolean).join(' · '), withheldSites(r.sourceSites)].filter(Boolean).join('<br>');
  const tied = relatedText(r);
  const parts = d.parts?.length ? `<section class="panel-section"><div class="section-heading">${heading('park', 'รายการที่ผูกกับสวนนี้')}<span class="hint">${num(d.parts.length)} ${UNIT} · ไม่รวมในยอดพื้นที่</span></div>${parkList(d.parts)}</section>` : '';
  return `<section class="detail-head store">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <div class="identity"><span class="identity-cue">${cueMarkup(r.series, {className: placed && !verified ? 'is-open' : ''})}</span><div>
        <p class="eyebrow eyebrow-cue">${esc(d.group?.th || '')}</p>
        <h2${LANG === 'en' && r.nameEn ? ' lang="th" translate="no"' : ''}>${esc(r.name || 'ไม่มีชื่อ')}</h2>
        ${subLine(r, 'branch-name', 'p')}</div></div>
      <div class="fact-chips">${stateChip}${totalChip}${relatedChip}${sizeChip(r)}${programmeChip(r)}${areaChip}${ctx.placeChips || districtChip}${accessChip}${operatingChip}${openedChip}${pointChip}</div>
      ${actionBar({kind: 'park', row: r, area: {place, province: prov}, point: verified ? {lat: r.latitude, lon: r.longitude, kind: r.point} : null})}
    </section>
    ${parkShapeSection(r, meta)}
    ${parkQualitySection(r, meta, {opened})}
    <section class="detail-foot">
      <details class="source-details"><summary>ที่มาและพิกัด</summary>
        <dl class="facts">
          <dt>แหล่ง</dt><dd>${sources || 'ทะเบียนวิจัย CityMETER Park'}</dd>
          <dt>รหัส</dt><dd><span class="hint data-number">${esc(r.id)}</span></dd>
          ${r.nameEn ? `<dt>${ENGLISH_NAME}</dt><dd lang="en">${esc(r.nameEn)}</dd>` : ''}
          <dt>ประเภท</dt><dd>${esc(d.group?.th || '')}</dd>
          <dt>พื้นที่</dt><dd>${esc([prov, district].filter(Boolean).join(' · '))} · ตามที่แหล่งระบุ</dd>
          ${r.access ? `<dt>การเข้าใช้</dt><dd>${esc(r.access.th)}</dd>` : ''}
          ${r.operating ? `<dt>สถานะตามแหล่ง</dt><dd>${esc(r.operating.th)}</dd>` : ''}
          <dt>เกณฑ์นับ</dt><dd>${esc(status.word)}${status.id === 'pass' ? '' : `<br>${r.reasons.map(x => esc(x.th)).join('<br>')}`}</dd>
          <dt>ยอดพื้นที่</dt><dd>${r.total ? 'รวมในยอดของจังหวัด' : `${esc(STATUS.outOfTotals)} · ${esc(tied || r.role.th)}`}</dd>
          <dt>พิกัด</dt><dd>${point}</dd>
          <dt>ตรวจเมื่อ</dt><dd>${nw(esc(thaiDate(r.checkedOn)))}</dd>
        </dl>
        <p class="links">${link(productionLink({province: r.province}), 'ดูจังหวัดนี้ใน CityMETER')}</p>
      </details>
    </section>
    ${parts}
    ${provenance(ctx, place, {points: r.point === 'reference', official: isOfficial, unverified: placed && !verified, checked: r.checkedOn, pointRead: r.pointReadOn, grounds: Boolean(r.grounds), city: Boolean(r.official)})}`;
}

/* ---------- Active filter chips ---------- */

export function renderFilterChips(values, labels) {
  const chips = [];
  const push = (key, text) => chips.push(`<li><button type="button" class="filter-chip" data-action="clear-filter" data-id="${esc(key)}" aria-label="ล้างตัวกรอง ${esc(text)}"><span>${esc(text)}</span><i aria-hidden="true">×</i></button></li>`);
  if (values.search) push('search', `ค้นหา “${values.search}”`);
  if (values.cohort && values.cohort !== 'all') push('cohort', labels.cohort?.[values.cohort] || values.cohort);
  if (values.group) push('group', labels.group[values.group] || values.group);
  if (values.reason) push('reason', labels.reason?.[values.reason] || values.reason);
  if (values.size) push('size', labels.size?.[values.size] || values.size);
  if (values.has) push('has', labels.has?.[values.has] || values.has);
  if (values.province) push('province', labels.province[values.province] || values.province);
  return chips.length ? `<ul class="filter-chips" aria-label="ตัวกรองที่ใช้อยู่">${chips.join('')}<li><button type="button" class="filter-chip clear-all" data-action="clear-filter" data-id="all">ล้างทั้งหมด</button></li></ul>` : '';
}
