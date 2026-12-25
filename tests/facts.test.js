/**
 * Park · what a view says of size, grounds and what a park holds (release 0.2.0): the first picture of every view, the
 * spread by size, the note of a filter that leaves out unknowns, a listing's sections, and the card of a park on the
 * map that the register does not list — in both languages.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readText} from './helpers.js';
import {filterRows, unknownUnder, summarize, unitWords, hasPoint, verifiedPoint} from '../js/model.js';
import {sizeSummary, perPerson, UNKNOWN} from '../js/size.js';
import {shapeKind} from '../js/grounds.js';
import {sizeLine, capacityLine, mapParksLine, firstPicture, sizeSection, unknownNote, sizeChip, programmeChip, sizesDiffer, parkShapeSection, parkQualitySection, mapParkCard, groundsSource, peopleSource} from '../js/facts-panel.js';
import {renderOverview, renderArea, renderPark} from '../js/panel.js';
import {buildOverview, buildAreaProfile, buildParkDetail} from '../js/profile-model.js';
import {summarizeAreaInsight} from '../js/area-insight.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, '\'').replace(/\s+/g, ' ').replace(/ ([,.)])/g, '$1').trim();
/** The English a view writes itself: what is left once the names kept in Thai (lang="th") are taken out. */
const own = html => text(html.replace(/<(\w+)[^>]*\blang="th"[^>]*>[\s\S]*?<\/\1>/g, ' '));
const THAI = /[\u0E01-\u0E3A\u0E40-\u0E4E]/;
const BANNED = /\b(scores?|ratings?|rated|footfall|visitors?)\b|คะแนน|เรตติ้ง|ผู้มาเยือน|นักท่องเที่ยว/i;
const pick = f => load().data.rows.find(f);

test('first picture: the known size together, a lower bound, with the number of listings it adds and the number in the total — never hidden for a small area, never a zero', () => {
  const {data} = load();
  const classes = data.sizeClasses, all = sizeSummary(data.rows, classes), th = text(sizeLine(all));
  assert.equal(th, 'ขนาดรวมอย่างน้อย 21,334 ไร่ จาก 773 รายการที่รู้ขนาด ในยอดพื้นที่ทั้งหมด 2,602 รายการ');
  assert.equal(text(sizeLine(all, 'en')), 'Known size together: at least 3,413 ha, from 773 listings of known size among the 2,602 listings in area totals');
  // One listing is read all the same.
  const one = sizeSummary([pick(r => r.total && r.officialSqm === 2400)], classes);
  assert.equal(text(sizeLine(one)), 'ขนาดรวมอย่างน้อย 1 ไร่ 2 งาน จาก 1 รายการที่รู้ขนาด ในยอดพื้นที่ทั้งหมด 1 รายการ');
  assert.equal(text(sizeLine(one, 'en')), 'Known size together: at least 2,400 sq m, from 1 listing of known size among the 1 listing in area totals');
  // Nothing known: said so, with the total; never “0 ไร่”.
  const none = sizeSummary(data.rows.filter(r => r.total && r.sqm == null).slice(0, 7), classes);
  assert.equal(text(sizeLine(none)), 'ยังไม่รู้ขนาดของรายการในมุมมองนี้ (ยอดพื้นที่ 7 รายการ)');
  assert.doesNotMatch(sizeLine(none), />0<| 0 ไร่/);
  assert.equal(sizeLine(sizeSummary([], classes)), '', 'a view whose total holds no listing says nothing of size');
  assert.equal(sizeLine(null), '');
});

test('ground per person: labelled an inference, said as “อย่างน้อย” with numerator and denominator; without the market file the line is simply not there', () => {
  const c = {sqm: 9193985.79, known: 631, total: 639, people: 5393293, month: '2026-11'};
  const th = text(capacityLine(c)), en = text(capacityLine(c, 'en'));
  assert.equal(th, 'ข้อสรุปจากข้อมูล (Inference) พื้นที่สวนที่รู้ขนาด อย่างน้อย 1.7 ตร.ม. ต่อคน จาก 631 รายการที่รู้ขนาด ในยอดพื้นที่ 639 รายการ ÷ คนในทะเบียนราษฎร 5,393,293 คน (พ.ย. 2569)');
  assert.equal(en, 'Inference from the data Known park ground: at least 1.7 sq m per person from 631 listings of known size (area total 639) ÷ 5,393,293 registered residents (Nov 2026)');
  assert.match(capacityLine(c), /class="evidence-chip"/);
  // No people (the file is absent, or the area is not in it), or no known size: no line, and no word that something is missing.
  for (const absent of [null, undefined, {...c, people: null}, {...c, people: 0}, {...c, known: 0}, {...c, sqm: 0}]) assert.equal(capacityLine(absent), '');
  assert.doesNotMatch(th + en, /มาตรฐาน|เกณฑ์|ควรมี|เพียงพอ|standard|benchmark|enough|should/i, 'compared with nothing');
  // The page: a 404 of the market file is a site that does not carry it yet — silent; any other failure is said (PARTIAL).
  const app = readText('js/app.js');
  assert.match(app, /\.catch\(e => \{ t\.failed\.add\(file\); if \(e\?\.status !== 404\) partial\('people'\); console\.warn\('people', e\); \}\)/);
  assert.match(app, /const residents = wholeReading\(\) && size\.known \? peopleOf\(address\) : null;/, 'only for the whole register of an area, never for a selection a filter narrowed');
  assert.match(app, /const wholeReading = \(\) => \{ const f = values\(\); return cohort\(\) === 'all' && !NARROWING\.some\(k => f\[k\]\); \};/);
  assert.match(app, /'people': \[/);
  assert.equal(peopleSource('2026-11'), 'คนในทะเบียนราษฎร พ.ย. 2569 (CityMETER · Administrative Area)');
  assert.equal(peopleSource(''), '');
  // The whole first picture without the file: the size and the parks on the map are there, the per-person line is not.
  const {data} = load();
  const picture = {size: sizeSummary(data.rows, data.sizeClasses), capacity: null, mapParks: 2879, mapParksShown: true};
  const html = firstPicture(picture);
  assert.ok(html.includes('aha-size') && html.includes('aha-map-parks') && !html.includes('capacity-line') && !/ต่อคน/.test(html));
  assert.ok(firstPicture({...picture, capacity: {sqm: picture.size.sqm, known: picture.size.known, total: picture.size.total, people: 65627487, month: '2026-11'}}).includes('0.52 ตร.ม. ต่อคน'));
  assert.equal(perPerson(picture.size.sqm, 65627487).toFixed(2), '0.52');
});

test('the parks on the map beside the register: their own count, said as unchecked and never added; under a filter of the register the line says no filter reads them', () => {
  const th = text(mapParksLine(2879, 'th', {shown: true})), en = text(mapParksLine(1, 'en', {shown: false}));
  assert.equal(th, 'และอีก 2,879 แห่งบนแผนที่ ยังไม่ได้ตรวจว่าเปิดให้คนทั่วไปใช้ · ไม่นับรวมกับสวนในทะเบียน ซ่อนบนแผนที่');
  assert.equal(en, 'And another 1 place on the map, not yet checked for public use · never counted with the register’s parks Show on the map');
  assert.match(mapParksLine(5, 'th', {shown: true}), /data-action="toggle-map-parks" aria-pressed="true"/, 'the reader’s switch stands on every screen size');
  assert.equal(mapParksLine(null), '', 'not read yet: nothing is said');
  assert.equal(text(mapParksLine(0)), 'บนแผนที่ไม่มีสวนอื่นนอกทะเบียนในพื้นที่นี้');
  const narrowed = text(mapParksLine(591, 'th', {shown: true, narrowed: true}));
  assert.equal(narrowed, 'นอกทะเบียน บนแผนที่มีอีก 591 แห่ง ยังไม่ได้ตรวจว่าเปิดให้คนทั่วไปใช้ · ตัวกรองไม่มีผลกับกลุ่มนี้ และไม่นับรวมกับสวนในทะเบียน ซ่อนบนแผนที่');
  // The headline pair beside it is the register's alone.
  const {data, raw, index} = load();
  const rows = filterRows(data.rows), s = summarize(rows);
  const ctx = {meta: data.meta, unit: unitWords(), index, groups: data.groups, picture: {size: sizeSummary(rows, data.sizeClasses), mapParks: raw.meta.mapParks.n, mapParksShown: true}};
  const view = renderOverview({insight: summarizeAreaInsight(rows, index), summary: s, overview: buildOverview(rows, index, {groups: data.groups, reasons: data.reasons}), focusMode: 'none', register: {listed: s.listed, counted: s.counted, review: s.review}, ctx});
  const t = text(view);
  assert.ok(t.includes('2,722 รายการในทะเบียนวิจัย 607 ผ่านเกณฑ์นับ ขนาดรวมอย่างน้อย 21,334 ไร่ จาก 773 รายการที่รู้ขนาด ในยอดพื้นที่ทั้งหมด 2,602 รายการ และอีก 2,879 แห่งบนแผนที่'), t.slice(0, 400));
  assert.ok(!t.includes(String(raw.meta.records + raw.meta.mapParks.n)) && !t.includes((raw.meta.records + raw.meta.mapParks.n).toLocaleString('en-US')), 'the two are never added');
  assert.equal((view.match(/class="hint panel-foot provenance"/g) || []).length, 1);
  assert.ok(t.includes('ขอบเขตและสิ่งที่มีในสวน OpenStreetMap 24 ธ.ค. 2569'), 'the provenance line names the map and its day');
  // A province view carries the same picture.
  const area = renderArea(buildAreaProfile(rows, 'BKK', index, data.groups, {reasons: data.reasons}), () => '#000000',
    {...ctx, picture: {size: sizeSummary(rows.filter(r => r.province === 'BKK'), data.sizeClasses), mapParks: 591, mapParksShown: true}, register: {listed: 643, counted: 595}});
  assert.ok(text(area).includes('643 รายการในทะเบียนวิจัย 595 ผ่านเกณฑ์นับ ขนาดรวมอย่างน้อย 5,746 ไร่ จาก 631 รายการที่รู้ขนาด ในยอดพื้นที่ทั้งหมด 639 รายการ และอีก 591 แห่งบนแผนที่'), text(area).slice(0, 400));
});

test('the spread by size: the page’s own classes with their ranges, the listings of unknown size beside them, the largest by name; every row filters the page', () => {
  const {data} = load();
  const s = sizeSummary(data.rows, data.sizeClasses), html = sizeSection(s, data.sizeClasses), t = text(html);
  assert.ok(t.includes('ขนาดสวน ชั้นขนาดของหน้านี้เอง · รายการในยอดพื้นที่'), 'the classes are said to be the page’s own');
  assert.ok(t.includes('สวนหย่อม ไม่ถึง 2 ไร่') && t.includes('สวนขนาดใหญ่ เกิน 125 ไร่') && t.includes('ยังไม่รู้ขนาด'));
  assert.equal((html.match(/data-action="filter-size"/g) || []).length, 5, 'four classes and “not known”');
  assert.match(html, new RegExp(`data-action="filter-size" data-value="${UNKNOWN}"`));
  assert.ok(t.includes('ใหญ่ที่สุดในมุมมองนี้') && t.includes(s.largest[0].name));
  assert.equal((html.match(/data-action="select-park"/g) || []).length, 5);
  assert.match(html, /class="mix-fill size-fill"/, 'one neutral tone: a class is no grade');
  assert.equal(sizeSection(sizeSummary([], data.sizeClasses), data.sizeClasses), '');
  const en = sizeSection(s, data.sizeClasses, {lang: 'en'});
  assert.ok(own(en).includes('Park size this page’s own size classes · listings in area totals') && own(en).includes('Pocket park under 0.32 ha'));
  assert.ok(!THAI.test(own(en)), `no Thai but names: ${(own(en).match(/.{0,20}[\u0E01-\u0E3A].{0,20}/) || [''])[0]}`);
});

test('a filter that leaves out listings whose fact is not known says how many, with a way to see them', () => {
  const {data} = load();
  const size = unknownUnder(data.rows, {size: 'large'}), note = unknownNote({...size}), t = text(note);
  assert.ok(t.includes(`ตัวกรองขนาดแสดงเฉพาะรายการที่รู้ขนาด · อีก ${size.size.toLocaleString('en-US')} รายการ ยังไม่รู้ขนาด จึงไม่อยู่ในผลนี้`), t);
  assert.match(note, new RegExp(`data-action="filter-size" data-value="${UNKNOWN}"`));
  const thing = data.things.find(x => x.id === 'playground'), has = unknownUnder(data.rows, {has: 'playground'});
  const hasNote = text(unknownNote({...has, thing}));
  assert.ok(hasNote.includes(`แสดงเฉพาะรายการที่แผนที่มีสนามเด็กเล่นอยู่ในขอบเขต · อีก ${has.has.toLocaleString('en-US')} รายการ แผนที่ยังไม่ได้ลงไว้หรือยังไม่มีขอบเขต ซึ่งไม่ได้แปลว่าไม่มี`), hasNote);
  assert.ok(text(unknownNote({...has, thing}, 'en')).includes(`for another ${has.has.toLocaleString('en-US')} listings the map has no such mark or no outline yet, which does not mean there is none`));
  assert.equal(unknownNote({size: 0, has: 0}), '');
  assert.equal(unknownNote(null), '');
  assert.equal(unknownNote({has: 12, thing: null}), '', 'no thing named: nothing to say');
  // The page computes it for every view and puts it above the result.
  const app = readText('js/app.js');
  assert.match(app, /ctx\.unknown = state\.unknown;/);
  assert.match(readText('js/panel.js'), /\$\{unknownNote\(ctx\.unknown\)\}\$\{aha\}/);
});

test('a listing: its size with the source, both sizes when they differ by more than a third, and what it is drawn with — an outline with the register’s rule, a circle said to be no shape, or neither', () => {
  const {data} = load();
  const meta = data.meta;
  const outline = pick(r => r.grounds?.usable && r.officialSqm != null && !sizesDiffer(r.officialSqm, r.grounds.sqm)), o = text(parkShapeSection(outline, meta));
  assert.ok(o.includes('ขนาดและขอบเขต') && o.includes(outline.sizeBasis.th) && o.includes('ขอบเขตจากแผนที่ OpenStreetMap') && o.includes('ข้อมูลแผนที่ถึง 24 ธ.ค. 2569'));
  assert.ok(o.includes(`เกณฑ์จับคู่ของทะเบียนวิจัย: “${outline.grounds.cls.th}”`), 'the match rule in the register’s own words');
  assert.match(parkShapeSection(outline, meta), new RegExp(`href="https://www\\.openstreetmap\\.org/(way|relation)/${outline.grounds.osm.slice(1)}"`));
  // Two sources that differ by more than a third: both, with their sources, neither called wrong.
  const differ = pick(r => r.grounds?.usable && r.officialSqm != null && sizesDiffer(r.officialSqm, r.grounds.sqm)), d = text(parkShapeSection(differ, meta));
  assert.ok(d.includes('ขนาดของขอบเขตบนแผนที่ ประมาณ') && d.includes('สองแหล่งให้ขนาดต่างกันเกินหนึ่งในสาม จึงแสดงทั้งสองค่า') && d.includes(differ.sizeBasis.th), d.slice(0, 300));
  assert.doesNotMatch(d, /ผิด|คลาดเคลื่อน|ไม่ถูกต้อง/);
  assert.equal(data.rows.filter(r => r.grounds?.usable && r.officialSqm != null && sizesDiffer(r.officialSqm, r.grounds.sqm, meta.size.differBy)).length, load().report.counts.size.differByMoreThanAThird);
  assert.deepEqual([sizesDiffer(100, 133), sizesDiffer(100, 134), sizesDiffer(100, 66), sizesDiffer(100, null), sizesDiffer(null, 100)], [false, true, true, false, false]);
  // A size from an outline alone is “ประมาณ”.
  const measured = pick(r => r.grounds?.usable && r.officialSqm == null);
  assert.match(text(parkShapeSection(measured, meta)), /ขนาด ประมาณ .* วัดจากขอบเขตบน OpenStreetMap/);
  assert.match(text(sizeChip(measured)), /^ประมาณ /);
  // A circle: said to be no shape, round the selected point.
  const circle = pick(r => shapeKind(r) === 'circle'), c = text(parkShapeSection(circle, meta));
  assert.ok(c.includes('วงกลมขนาดเท่าเนื้อที่ที่แหล่งระบุ ไม่ใช่รูปจริงของสวน') && c.includes('วงกลมอยู่รอบจุดที่ทะเบียนวิจัยเลือก'));
  assert.ok(text(parkShapeSection(circle, meta, {lang: 'en'})).includes('A circle of the size the source states, not the park’s real shape'));
  // A size and no selected point: the size in words, no circle, and why.
  const noPoint = pick(r => r.officialSqm != null && !shapeKind(r));
  assert.ok(!(hasPoint(noPoint) && verifiedPoint(noPoint)));
  assert.ok(text(parkShapeSection(noPoint, meta)).includes('ไม่วาดวงกลมขนาดเท่าเนื้อที่ เพราะยังไม่มีจุดที่ทะเบียนวิจัยเลือก'));
  // Nothing known: said so, never 0.
  const unknown = pick(r => r.sqm == null && !r.grounds), u = text(parkShapeSection(unknown, meta));
  assert.ok(u.includes('ยังไม่รู้ขนาด') && u.includes('ยังไม่มีขอบเขตของสวนนี้'));
  assert.match(sizeChip(unknown), /is-quiet/);
  assert.doesNotMatch(parkShapeSection(unknown, meta), />0 |0 ไร่|0 ตร/);
  // An outline under the register's review is named, never drawn.
  const review = pick(r => r.grounds && !r.grounds.usable);
  assert.ok(text(parkShapeSection(review, meta)).includes('มีขอบเขตบน OpenStreetMap ที่ทะเบียนวิจัยยังรอตรวจ จึงยังไม่ใช้บนเว็บ'));
  assert.equal(programmeChip({}), '');
  assert.match(text(programmeChip(pick(r => r.programme))), /^สวน 15 นาที$/);
});

test('a listing: what the map holds in the park, with the sentence that what the map does not hold is not proof of absence; hours and access only as the map states them, with its day', () => {
  const {data} = load();
  const meta = data.meta;
  const full = pick(r => r.grounds?.usable && r.grounds.inside.length >= 5 && r.grounds.hours), html = parkQualitySection(full, meta), t = text(html);
  assert.ok(t.startsWith('สิ่งที่มีในสวนตามแผนที่ OpenStreetMap · 24 ธ.ค. 2569'), t.slice(0, 80));
  for (const x of full.grounds.inside) assert.ok(t.includes(`${x.th} ${x.n}`), `${x.th}: its count`);
  assert.ok(t.includes('จำนวนที่แผนที่ลงไว้ในขอบเขตของสวน · สิ่งที่แผนที่ไม่มีไม่ได้แปลว่าไม่มีจริง'));
  assert.ok(t.includes('เวลาเปิด') && t.includes('ตามแผนที่ OpenStreetMap ณ 24 ธ.ค. 2569'));
  const en = parkQualitySection(full, meta, {lang: 'en'});
  assert.ok(own(en).includes('What the map holds in the park') && own(en).includes('What the map does not hold is not proof that it is not there') && own(en).includes('per OpenStreetMap as of 24 Dec 2026'));
  assert.ok(!THAI.test(own(en)), (own(en).match(/.{0,20}[\u0E01-\u0E3A].{0,20}/) || [''])[0]);
  // A usable outline with nothing mapped inside: said so, with the same sentence — never “has none”.
  const empty = pick(r => r.grounds?.usable && !r.grounds.inside.length), e = text(parkQualitySection(empty, meta));
  assert.ok(e.includes('แผนที่ยังไม่ได้ลงสิ่งเหล่านี้ไว้ในขอบเขตของสวน') && e.includes('สิ่งที่แผนที่ไม่มีไม่ได้แปลว่าไม่มีจริง'));
  assert.doesNotMatch(e, /ไม่มีห้องน้ำ|ไม่มีสนาม/);
  // No usable outline: nothing can be counted yet.
  const none = pick(r => !r.grounds && r.programme), n = text(parkQualitySection(none, meta));
  assert.ok(n.includes('ยังไม่มีขอบเขตของสวนนี้บนแผนที่ที่ใช้ได้ จึงยังนับสิ่งที่อยู่ในสวนไม่ได้') && n.includes('โครงการ สวน 15 นาที') && n.includes('ตามที่ทะเบียนวิจัยบันทึก'));
  assert.ok(!n.includes('เวลาเปิด'), 'no hours where the map states none');
  // The whole card of a listing: the two sections, one provenance line that names the map when the outline shows.
  const {index} = load();
  const card = renderPark(buildParkDetail(full, {scopeRows: data.rows, index, groups: data.groups, allRows: data.rows}), {meta, unit: unitWords(), index, groups: data.groups});
  assert.ok(card.includes('class="panel-section park-shape"') && card.includes('class="panel-section park-quality"'));
  assert.ok(card.indexOf('park-shape') < card.indexOf('park-quality') && card.indexOf('park-quality') < card.indexOf('panel-foot provenance'));
  assert.equal((card.match(/class="hint panel-foot provenance"/g) || []).length, 1);
  assert.ok(text(card).includes(groundsSource(meta)), 'the outline’s source and day stand in the provenance line');
});

test('the card of a park on the map that the register does not list: name, kind, size, what is mapped inside, hours — and that nobody has checked it', () => {
  const {data} = load();
  const x = {osm: 'w123', name: 'สวนตัวอย่าง', nameEn: 'Sample Park', kind: {th: 'สวน', en: 'Park'}, sqm: 3745, inside: [{th: 'สนามเด็กเล่น', en: 'Playground', n: 1}], hours: 'Mo-Su 05:30-19:00'};
  const t = text(mapParkCard(x, data.meta));
  assert.ok(t.startsWith('สวนบนแผนที่ที่ยังไม่อยู่ในทะเบียน สวนตัวอย่าง Sample Park สวน · ประมาณ 2 ไร่ 1 งาน ตามแผนที่มี สนามเด็กเล่น 1 เวลาเปิด: ทุกวัน 05:30–19:00'), t);
  assert.ok(t.includes('ยังไม่ได้ตรวจว่าเปิดให้คนทั่วไปใช้ จึงไม่นับรวมกับสวนในทะเบียน · สิ่งที่แผนที่ไม่มีไม่ได้แปลว่าไม่มีจริง') && t.includes('© OpenStreetMap contributors'));
  assert.match(mapParkCard(x, data.meta), /href="https:\/\/www\.openstreetmap\.org\/way\/123"/);
  assert.ok(text(mapParkCard({...x, name: '', nameEn: '', inside: [], hours: ''}, data.meta)).includes('ไม่มีชื่อบนแผนที่'));
  const en = mapParkCard(x, data.meta, 'en');
  assert.ok(own(en).includes('A park on the map that the register does not list') && own(en).includes('Not yet checked for public use, so it is not counted with the register’s parks'));
});

test('no view grades a park, and the page never says score, rating, footfall or visitors', () => {
  const {data, index} = load();
  const meta = data.meta, rows = filterRows(data.rows), s = summarize(rows), classes = data.sizeClasses;
  const ctx = {meta, unit: unitWords(), index, groups: data.groups, picture: {size: sizeSummary(rows, classes), capacity: {sqm: 1e6, known: 5, total: 9, people: 1e5, month: '2026-11'}, mapParks: 10, mapParksShown: true}};
  const views = [renderOverview({insight: summarizeAreaInsight(rows, index), summary: s, overview: buildOverview(rows, index, {groups: data.groups, reasons: data.reasons}), focusMode: 'none', register: {listed: s.listed, counted: s.counted, review: s.review}, ctx}),
    renderArea(buildAreaProfile(rows, 'BKK', index, data.groups, {reasons: data.reasons}), () => '#000000', ctx),
    ...['th', 'en'].flatMap(lang => [sizeSection(ctx.picture.size, classes, {lang}), firstPicture(ctx.picture, lang), unknownNote({size: 3, has: 4, thing: data.things[2]}, lang),
      ...data.rows.filter(r => r.grounds?.usable).slice(0, 25).flatMap(r => [parkShapeSection(r, meta, {lang}), parkQualitySection(r, meta, {lang})])])];
  for (const html of views) {
    assert.doesNotMatch(text(html), BANNED);
    assert.doesNotMatch(text(html), /ดีที่สุด|ดีกว่า|ยอดเยี่ยม|คุณภาพสูง|อันดับคุณภาพ|\bbest\b|top-rated|high quality|★|⭐/i, 'nothing puts parks in an order of merit');
  }
  const html = readText('index.html');
  const page = text(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')) + [...html.matchAll(/(?:title|aria-label|content|placeholder)="([^"]*)"/g)].map(m => m[1]).join(' ');
  assert.doesNotMatch(page, BANNED, 'the page’s own text');
  const dictionary = readText('js/lang-en.js').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(dictionary, BANNED, 'the English words');
  for (const f of ['js/facts-panel.js', 'js/level-panel.js', 'js/size.js', 'js/grounds.js', 'js/levels.js']) {
    const strings = [...readText(f).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').matchAll(/(['`])((?:\\.|(?!\1).)*)\1/g)].map(m => m[2]).join(' ');
    assert.doesNotMatch(strings, BANNED, `${f}: the words it prints`);
  }
  // The help says what the page does instead.
  assert.ok(page.includes('หน้านี้บอกเฉพาะสิ่งที่บันทึกไว้ ไม่ตัดสินว่าสวนใดดีกว่า'));
});
