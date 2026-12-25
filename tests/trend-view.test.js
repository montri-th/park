/**
 * Children aged 0–14 in the area (docs/new-demo/STARTER.md §7, a context set): Administrative Area's population pack
 * read by URL, the 0–14 line with the shared module's pieces, the share among the people with an age, and the views
 * that show them.
 *   files   the URL of the pack for the country and for a province · a file that is not the contract or names another
 *           measure is refused
 *   share   young ÷ (0–14 + 15–59 + 60+) from the files' own numbers, the same month a year earlier, percentage points;
 *           a month any group lacks has no share (never 0)
 *   views   the section under a heading that names it the area's context, on the overview and on a province, the source
 *           inside the one provenance line, English without Thai, no section without the file
 * The files count people in the civil register: never park users, visitors or demand.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readJSON, readText} from './helpers.js';
import {renderOverview, renderArea, trendSection} from '../js/panel.js';
import {buildOverview, buildAreaProfile} from '../js/profile-model.js';
import {summarizeAreaInsight} from '../js/area-insight.js';
import {filterRows, summarize, unitWords} from '../js/model.js';
import {CONTEXT_BASE, MEASURES, contextDocs, contextFile, provinceOf, trendAt, trendBlocks, trendSource, validTrend, shareAt, shareReading, shareText, defaultChip} from '../js/trend-view.js';
import {TREND_SCHEMA, TREND_PACK_SCHEMA} from '../js/shell/trend.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const pack = readJSON('tests/fixtures/population-context-BKK.json');
const docs = contextDocs(pack);
const NAMES = {TH: ['ประเทศไทย', 'Thailand'], BKK: ['กรุงเทพมหานคร', 'Bangkok']};
const nameOf = (at, lang = 'th') => NAMES[at]?.[lang === 'en' ? 1 : 0] || at;
const point = (key, at, period) => docs[key].areas[at].find(p => p[0] === period);

test('the three measures come out of one pack, by the province of the place; nothing is read from production or copied here', () => {
  assert.equal(CONTEXT_BASE, '../administrativearea/data/trend/population-pack/');
  assert.equal(contextFile('TH'), '../administrativearea/data/trend/population-pack/TH.json');
  assert.equal(contextFile('BKK'), '../administrativearea/data/trend/population-pack/BKK.json');
  assert.equal(contextFile(''), '../administrativearea/data/trend/population-pack/TH.json');
  assert.equal(pack.schema, TREND_PACK_SCHEMA);
  assert.deepEqual(Object.values(MEASURES).map(m => m.id), ['population-age-0-14', 'population-age-15-59', 'population-age-60-plus']);
  assert.deepEqual(Object.keys(docs), ['young', 'working', 'older']);
  assert.equal(contextDocs({...pack, docs: {}}).young, null, 'a measure the pack lacks is null');
  assert.equal(provinceOf(''), 'TH');
  assert.equal(provinceOf('TH'), 'TH');
  assert.equal(provinceOf('KKN'), 'KKN');
  assert.equal(trendAt({}), 'TH');
  assert.equal(trendAt({province: 'KKN'}), 'KKN', 'the province is the one level this page opens');
  for (const [key, m] of Object.entries(MEASURES)) {
    assert.equal(docs[key].schema, TREND_SCHEMA);
    assert.ok(validTrend(docs[key], m.id), key);
  }
  assert.equal(validTrend(docs.working, MEASURES.young.id), false, 'another measure is refused');
  assert.equal(validTrend({...docs.young, schema: 'other'}, MEASURES.young.id), false);
  const src = readText('js/trend-view.js');
  assert.match(src, /from '\.\/shell\/trend\.js'/, 'the shared trend module reads the files');
  assert.ok(!/https?:\/\//.test(src), 'a relative address only: no host is named');
  // The page keeps no copy of the files (the context set is Administrative Area's).
  assert.match(readText('js/app.js'), /fetchJSON\(file, \{timeout: 90000\}\)/);
});

test('the share is the 0–14 over the three age groups, from the files’ own numbers', () => {
  for (const at of ['TH', 'BKK']) {
    const reading = shareReading(docs, at);
    const [y, w, o] = ['young', 'working', 'older'].map(k => point(k, at, '2026-11')[1]);
    assert.equal(reading.now.period, '2026-11');
    assert.equal(reading.now.young, y);
    assert.equal(reading.now.withAge, y + w + o);
    assert.equal(reading.now.pct, (y / (y + w + o)) * 100);
    const [y0, w0, o0] = ['young', 'working', 'older'].map(k => point(k, at, '2025-11')[1]);
    assert.equal(reading.before.pct, (y0 / (y0 + w0 + o0)) * 100);
  }
  // Bangkok, November 2026: 583,305 of 5,252,996 people with an age.
  assert.deepEqual([point('young', 'BKK', '2026-11')[1], shareReading(docs, 'BKK').now.withAge], [583305, 5252996]);
  assert.match(shareText(shareReading(docs, 'BKK'), 'BKK', {nameOf}), /^กรุงเทพมหานคร · เด็กอายุ 0–14 ปีเป็น 11\.1% ของคนที่มีอายุในทะเบียน \(พ\.ย\. 2569\) · เดือนเดียวกันปีก่อน \d+\.\d% \([+−±]\d+\.\d จุด\)$/);
  assert.match(shareText(shareReading(docs, 'BKK'), 'BKK', {nameOf, lang: 'en'}), /^Bangkok · children aged 0–14 were 11\.1% of the people with an age in the register \(Nov 2026\) · the same month a year earlier \d+\.\d% \([+−±]\d+\.\d percentage points\)$/);
});

test('a month any age group lacks has no share, never 0', () => {
  const broken = structuredClone(docs);
  const last = broken.older.areas.BKK.at(-1);
  last[1] = null; last[2] = 'suppressed';
  assert.equal(shareAt(broken, 'BKK', '2026-11'), null);
  const reading = shareReading(broken, 'BKK');
  assert.equal(reading.now.period, '2026-10', 'the latest month all three hold');
  assert.equal(shareReading({young: docs.young}, 'BKK'), null, 'without the other groups there is no share');
  assert.equal(shareText(null, 'BKK'), '');
});

test('the block: the line with the module’s pieces, then the share; nothing without a measured month', () => {
  const th = text(trendBlocks(docs, 'BKK', {nameOf}));
  assert.match(th, /กรุงเทพมหานคร · คนอายุ 0–14 ปี: เฉลี่ย 12 เดือนล่าสุด/);
  assert.match(th, /เด็กอายุ 0–14 ปีเป็น \d+\.\d% ของคนที่มีอายุในทะเบียน/);
  assert.match(th, /ดูเป็นตาราง/);
  assert.doesNotMatch(th, /undefined|NaN|null/);
  assert.equal(defaultChip(docs.young, 'BKK'), 'all', 'three years in the fixture: no ten-year chip');
  const en = text(trendBlocks(docs, 'BKK', {nameOf, lang: 'en'}));
  assert.match(en, /Bangkok · People aged 0–14: average of the latest 12 months/);
  assert.match(en, /percentage points/);
  assert.doesNotMatch(en, /[฀-๿]/, 'no Thai on the English page');
  assert.equal(trendBlocks(docs, 'KKN', {nameOf}), '', 'a place the file does not hold');
  assert.equal(trendBlocks({}, 'BKK', {nameOf}), '');
  assert.match(trendSource(docs.young), /^คนตามอายุ: ทะเบียนราษฎร \(CityMETER production\) ผ่าน CityMETER Administrative Area อ่าน /);
  assert.doesNotMatch(trendSource(docs.young, 'en'), /[฀-๿]/);
  // The words never turn the people of an area into park users or demand.
  for (const s of [th, en]) assert.doesNotMatch(s, /ผู้ใช้สวน|ผู้มาเยือน|ความต้องการ|park users|visitors|demand/i);
});

test('the views: the section under a heading that names it the area’s context, the source in the one provenance line', () => {
  const {data, index} = load();
  const rows = filterRows(data.rows), s = summarize(rows);
  const trend = {html: trendBlocks(docs, 'BKK', {nameOf}), source: trendSource(docs.young)};
  const ctx = {meta: data.meta, unit: unitWords(), index, groups: data.groups, filtered: false, trend};
  const area = renderArea(buildAreaProfile(rows, 'BKK', index, data.groups, {reasons: data.reasons}), () => '#000', ctx);
  const overview = renderOverview({insight: summarizeAreaInsight(rows, index), summary: s, overview: buildOverview(rows, index, {groups: data.groups, reasons: data.reasons}),
    focusMode: 'none', register: {listed: s.listed, counted: s.counted, review: s.review}, ctx});
  for (const html of [area, overview]) {
    assert.equal((html.match(/class="hint panel-foot provenance"/g) || []).length, 1, 'one provenance line');
    assert.match(text(html), /บริบทพื้นที่: เด็กอายุ 0–14 ปี คน · ทะเบียนราษฎร/);
    assert.match(text(html), /คนตามอายุ: ทะเบียนราษฎร \(CityMETER production\)/);
    assert.ok(html.indexOf('trend-section') < html.indexOf('panel-foot provenance'), 'the section comes before the provenance line');
    assert.ok(html.indexOf('trend-section') > html.indexOf('reason-section'), 'the area’s context comes after the listings’ own figures');
  }
  assert.equal(trendSection({}), '');
  const bare = renderArea(buildAreaProfile(rows, 'BKK', index, data.groups, {reasons: data.reasons}), () => '#000', {...ctx, trend: null});
  assert.doesNotMatch(bare, /trend-section|คนตามอายุ/);
  // A listing's own panel shows no area context: the files count people, never a park.
  // … and so does an open district or subdistrict: the files are read by province.
  assert.match(readText('js/app.js'), /if \(\(mode === 'area' && !open\) \|\| mode === 'overview'\) ctx\.trend = trendCtx\(mode === 'area' \? id : ''\);/);
});
