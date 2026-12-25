/** Park · what a park offers (release 0.3.0): the map's marks and Bangkok's own pages, each with its source and day, never a “no”. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readText} from './helpers.js';
import {filterRows, unknownUnder} from '../js/model.js';
import {hasThing, onTheMap, saidByCity, hoursSpan, hoursOf, offerSummary, offerSection, cityBlock, cityFacts, sameHours} from '../js/offer.js';
import {parkQualitySection} from '../js/facts-panel.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([,.)])/g, '$1').trim();
const THAI = /[\u0E01-\u0E3A\u0E40-\u0E4E]/;

test('the pages of the city: the 106 parks of its list, each fact with a reading, one page per park on its own site', () => {
  const {raw, data, report} = load(), O = raw.meta.official, listed = data.rows.filter(r => r.official);
  assert.equal(listed.length, 106);
  assert.equal(O.parks, 106);
  assert.ok(listed.every(r => r.province === 'BKK' && r.sizeBasis?.id === 'list106'), 'only parks of the main and secondary list of the city');
  assert.equal(listed.filter(r => r.official.has.length || r.official.hours || r.official.fee).length, O.described);
  for (const x of O.things) assert.equal(listed.filter(r => saidByCity(r, x.id)).length, x.rows, x.id);
  assert.equal(listed.filter(r => r.official.hours).length, report.counts.official.hours);
  for (const r of listed) {
    if (r.official.url) assert.match(r.official.url, /^https:\/\/[a-z]+\.bangkok\.go\.th\//, r.id);
    assert.ok(r.official.has.every(x => x.th && x.en && x.id), `${r.id}: every thing has its words`);
    if (r.official.hours) assert.ok(hoursSpan(r.official.hours), `${r.id}: ${r.official.hours}`);
  }
  assert.ok(report.counts.official.designOnly > 0, 'what a design meant to hold is counted apart and not shown as there');
});

test('a view: how many parks have each thing by either source, the hours that are known, and that no source is no proof', () => {
  const {data} = load(), rows = data.rows.filter(r => r.province === 'BKK'), s = offerSummary(rows, data.thingFilters);
  for (const x of s.things) assert.equal(x.n, rows.filter(r => onTheMap(r, x.id) || saidByCity(r, x.id)).length, x.id);
  assert.deepEqual(s.things.map(x => x.n), s.things.map(x => x.n).sort((a, b) => b - a));
  assert.ok(s.hours.known >= 43 && s.hours.early <= s.hours.known && s.hours.late <= s.hours.known && s.hours.always <= s.hours.early);
  const th = text(offerSection(s)), en = offerSection(s, {lang: 'en'});
  assert.ok(th.startsWith('สิ่งที่มีในสวน รายการที่แผนที่หรือหน้าเว็บของ กทม. ระบุ'), th.slice(0, 80));
  assert.ok(th.includes(`มีข้อมูลเรื่องนี้ ${s.described} จาก ${rows.length} รายการ · สิ่งที่ยังไม่มีแหล่งใดระบุ ไม่ได้แปลว่าไม่มี`));
  assert.ok(!THAI.test(text(en)), 'the English view has no Thai');
  assert.match(offerSection(s), /data-action="filter-has" data-value="toilets"/);
  assert.equal(offerSection(offerSummary([], data.thingFilters)), '', 'nothing described: no section, no zero');
  // A press on a row is the filter of the same name, and what it leaves out is said.
  const n = s.things.find(x => x.id === 'toilets').n;
  assert.equal(filterRows(data.rows, {province: 'BKK', has: 'toilets'}).length, n);
  assert.equal(unknownUnder(data.rows, {province: 'BKK', has: 'toilets'}).has, rows.length - n);
  assert.match(readText('js/app.js'), /case 'filter-has': filterChoice\('has', value\); break;/);
});

test('a park of the list of the city: what its page names, its hours and fee with the day they were read; a page that names nothing says so', () => {
  const {data} = load(), meta = data.meta, chatuchak = data.rows.find(r => r.official?.has.length >= 2 && r.official.hours && r.official.fee);
  const t = text(parkQualitySection(chatuchak, meta));
  assert.ok(t.startsWith('สิ่งที่มีในสวน หน้าเว็บของ กทม. และแผนที่ ตามหน้าเว็บของ กทม.'), t.slice(0, 90));
  assert.ok(t.includes('ค่าเข้า') && t.includes('เวลาเปิด') && t.includes('ตามหน้าเว็บของ กทม. ณ 25 ธ.ค. 2569'));
  const en = text(parkQualitySection(chatuchak, meta, {lang: 'en'}).replace(/<(\w+)[^>]*\blang="th"[^>]*>[\s\S]*?<\/\1>/g, ' '));
  assert.ok(!THAI.test(en), en);
  const silent = data.rows.find(r => r.official && !r.official.has.length && !r.official.hours);
  assert.ok(text(cityBlock(silent, meta)).includes('หน้าเว็บยังไม่ได้บอกสิ่งอำนวยความสะดวกของสวนนี้'));
  assert.deepEqual(cityFacts(silent, meta), {});
  assert.equal(cityBlock(data.rows.find(r => !r.official), meta), '');
  // The map's hours stand beside the city's only when they differ.
  assert.ok(sameHours('05:00-21:00', 'Mo-Su 05:00-21:00') && !sameHours('05:00-21:00', '05:00-20:00') && !sameHours('24/7', ''));
  assert.equal(hoursSpan('Mo-Fr 05:00-21:00'), null, 'hours that differ by day are not compared');
  assert.ok(hoursOf(chatuchak) === chatuchak.official.hours && hasThing(chatuchak, chatuchak.official.has[0].id));
});
