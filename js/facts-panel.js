/**
 * Park · what a view says of size, grounds and what a park holds, as HTML strings (release 0.2.0). Pure: no DOM, no map.
 *
 * Written in both languages here (`lang`): a size is said in ไร่-งาน-ตร.ว. in Thai and in square metres or hectares in
 * English, so these sentences cannot be one Thai text put through the page's dictionary. Names stand in elements of
 * their own, as their sources write them.
 *
 * The rules these words keep (DATA_METHOD.md §8–§11):
 *   - a size is said with where it comes from; a size measured from an outline is “ประมาณ”; a sum is “อย่างน้อย”, with
 *     the number of listings it adds and the number an area total holds; a size that is not known is said so, never 0;
 *   - when an official size and the outline's differ by more than a third both are printed with their sources, and
 *     neither is called wrong;
 *   - what the map holds inside a park is a count of what is mapped: what the map does not hold is not proof that it is
 *     not there — the sentence of the register's own method tab stands under every such list;
 *   - a circle of the stated size is said to be no shape; a park on the map that the register does not list is said to
 *     be unchecked and is never added to the register's numbers;
 *   - ground per registered person is labelled an inference, said as “อย่างน้อย”, and compared with nothing;
 *   - nothing here grades a park or puts parks in an order of merit.
 */
import {esc, num, nw, pic, heading, say, many, dayText, monthText, LANG} from './html.js';
import {cityBlock, cityFacts, sameHours} from './offer.js';
import {sizeText, classRange, knownSqm, sizeSource, perPerson, perPersonText, hoursText, UNKNOWN} from './size.js';
import {provinceByCode, safeURL} from './model.js';
import {shapeKind} from './grounds.js';

const EN = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});
const count = (n, lang) => (lang === 'en' ? EN.format(n) : num(n));
const listings = (n, lang) => say(lang, 'รายการ', many(n, 'listing'));
const osmLink = (osm, label) => (/^[wr]\d+$/.test(osm || '') ? `<a class="source-link" href="https://www.openstreetmap.org/${osm[0] === 'w' ? 'way' : 'relation'}/${osm.slice(1)}" target="_blank" rel="noopener">${esc(label)}</a>` : esc(label));

/** A listing's size in words: {text, source: 'official' | 'outline' | ''}. An outline's size is rounded and said as about. */
export function sizeWords(row, lang = LANG) {
  const source = sizeSource(row), sqm = knownSqm(row);
  if (!source) return {text: '', source: ''};
  if (source === 'official') return {text: sizeText(sqm, {lang, exact: true}), source};
  return {text: `${say(lang, 'ประมาณ', 'about')} ${sizeText(sqm, {lang})}`, source};
}
const outlineWords = (sqm, lang) => `${say(lang, 'ประมาณ', 'about')} ${sizeText(sqm, {lang})}`;

/** The source part of a provenance line for the outlines and what the map holds: “ขอบเขตและสิ่งที่มีในสวน OpenStreetMap 24 ธ.ค. 2569”. */
export const groundsSource = (meta, lang = LANG) => (meta?.grounds?.dataDate
  ? say(lang, `ขอบเขตและสิ่งที่มีในสวน OpenStreetMap ${dayText(meta.grounds.dataDate, 'th')}`, `outlines and what the map holds: OpenStreetMap, ${dayText(meta.grounds.dataDate, 'en')}`) : '');
/** … and for the people a size is divided by. */
export const peopleSource = (month, lang = LANG) => (month
  ? say(lang, `คนในทะเบียนราษฎร ${monthText(month, 'th')} (CityMETER · Administrative Area)`, `registered residents, civil register, ${monthText(month, 'en')} (CityMETER · Administrative Area)`) : '');

/* ---------- the first picture of a view ---------- */

/**
 * The known size of a view in one line: what the sizes add up to, from how many listings, among how many an area total
 * holds (js/size.js sizeSummary). '' for a view whose area total holds no listing.
 */
export function sizeLine(s, lang = LANG) {
  if (!s?.total) return '';
  const total = nw(`${count(s.total, lang)} ${listings(s.total, lang)}`);
  if (!s.known) return `<p class="aha-size">${pic('area')}${say(lang, `ยังไม่รู้ขนาดของรายการในมุมมองนี้ (ยอดพื้นที่ ${total})`, `No listing of this view has a known size yet (area total: ${total})`)}</p>`;
  const sum = `<strong class="size-figure nowrap">${esc(sizeText(s.sqm, {lang}))}</strong>`, known = nw(`<strong class="data-number">${count(s.known, lang)}</strong> ${say(lang, 'รายการที่รู้ขนาด', `${many(s.known, 'listing')} of known size`)}`);
  return `<p class="aha-size">${pic('area')}${say(lang, `ขนาดรวมอย่างน้อย ${sum} จาก ${known} ในยอดพื้นที่ทั้งหมด ${total}`, `Known size together: at least ${sum}, from ${known} among the ${total} in area totals`)}</p>`;
}

/**
 * Known park ground per registered person of the area — an inference, a lower bound, compared with nothing.
 * {sqm, known, total, people, month}; '' without a known size or without people (the line is then simply not there).
 */
export function capacityLine(c, lang = LANG) {
  const value = c ? perPerson(c.sqm, c.people) : null;
  if (!value || !c.known) return '';
  const said = perPersonText(value, lang);
  const basis = say(lang,
    `จาก ${count(c.known, lang)} รายการที่รู้ขนาด ในยอดพื้นที่ ${count(c.total, lang)} รายการ ÷ คนในทะเบียนราษฎร ${count(c.people, lang)} คน (${monthText(c.month, 'th')})`,
    `from ${count(c.known, lang)} ${many(c.known, 'listing')} of known size (area total ${count(c.total, lang)}) ÷ ${count(c.people, lang)} registered residents (${monthText(c.month, 'en')})`);
  return `<p class="capacity-line"><span class="evidence-chip">${say(lang, 'ข้อสรุปจากข้อมูล (Inference)', 'Inference from the data')}</span><br>${say(lang, 'พื้นที่สวนที่รู้ขนาด อย่างน้อย', 'Known park ground: at least')} <strong class="size-figure nowrap">${esc(said)} ${say(lang, 'ตร.ม. ต่อคน', 'sq m per person')}</strong><br><span class="hint">${esc(basis)}</span></p>`;
}

/**
 * Beside the register's numbers: how many parks the map holds here that the register does not list. `n` null: not read
 * yet (nothing is said); 0: the map holds none here. `shown`: the state of their layer (the line carries its switch);
 * `narrowed`: a filter of the register is on, which reads none of them.
 */
export function mapParksLine(n, lang = LANG, {shown = null, narrowed = false} = {}) {
  if (n == null) return '';
  if (!n) return `<p class="aha-map-parks">${say(lang, 'บนแผนที่ไม่มีสวนอื่นนอกทะเบียนในพื้นที่นี้', 'The map holds no park here beyond the register’s')}</p>`;
  const places = nw(`<strong class="data-number">${count(n, lang)}</strong> ${say(lang, 'แห่งบนแผนที่', `${many(n, 'place')} on the map`)}`);
  // The reader's switch for their layer (also in the map key): the same on every screen size.
  const toggle = shown == null ? '' : ` <button type="button" class="link-button" data-action="toggle-map-parks" aria-pressed="${shown}">${shown ? say(lang, 'ซ่อนบนแผนที่', 'Hide on the map') : say(lang, 'แสดงบนแผนที่', 'Show on the map')}</button>`;
  // Under a filter of the register the parks on the map are all still there: no filter reads them.
  const bare = nw(`<strong class="data-number">${count(n, lang)}</strong> ${say(lang, 'แห่ง', many(n, 'place'))}`);
  if (narrowed) return `<p class="aha-map-parks">${say(lang, `นอกทะเบียน บนแผนที่มีอีก ${bare} ยังไม่ได้ตรวจว่าเปิดให้คนทั่วไปใช้`, `Beside the register, the map holds another ${bare}, not yet checked for public use`)} <span class="hint">· ${say(lang, 'ตัวกรองไม่มีผลกับกลุ่มนี้ และไม่นับรวมกับสวนในทะเบียน', 'the filters do not apply to them, and they are never counted with the register’s parks')}</span>${toggle}</p>`;
  return `<p class="aha-map-parks">${say(lang, `และอีก ${places} ยังไม่ได้ตรวจว่าเปิดให้คนทั่วไปใช้`, `And another ${places}, not yet checked for public use`)} <span class="hint">· ${say(lang, 'ไม่นับรวมกับสวนในทะเบียน', 'never counted with the register’s parks')}</span>${toggle}</p>`;
}

/** The lines under the register's two numbers: known size, ground per person, the parks on the map beside the register. */
export const firstPicture = ({size = null, capacity = null, mapParks = null, mapParksShown = null, mapParksNarrowed = false} = {}, lang = LANG) => `${sizeLine(size, lang)}${capacityLine(capacity, lang)}${mapParksLine(mapParks, lang, {shown: mapParksShown, narrowed: mapParksNarrowed})}`;

/* ---------- the spread by size ---------- */

/**
 * The spread of a view by the page's own size classes, the listings whose size is not known beside them, and the largest
 * by name. Every row filters the page to its class (`filter-size`); the bars are one neutral tone: a class is no grade.
 * `where`: Map(row id → place name) for a view of many provinces.
 */
export function sizeSection(s, classes = [], {lang = LANG, where = null} = {}) {
  if (!s?.total) return '';
  const top = Math.max(1, s.unknown, ...s.byClass.map(c => c.count));
  const row = (id, label, small, n, sqm, title) => `<li><button type="button" class="mix-row" data-action="filter-size" data-value="${esc(id)}" title="${esc(title)}"><span class="mix-label"><span>${esc(label)}</span>${small ? ` <small>${esc(small)}</small>` : ''}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill size-fill" style="width:${n ? Math.max(3, Math.round((n / top) * 100)) : 0}%"></span></span>
      <span class="mix-value data-number">${count(n, lang)}${sqm ? `<small>${esc(sizeText(sqm, {lang}))}</small>` : ''}</span></button></li>`;
  const rows = s.byClass.map(c => row(c.id, say(lang, c.th, c.en), classRange(c, classes, lang), c.count, c.sqm, say(lang, `ดูเฉพาะ${c.th}`, `Show only: ${c.en.toLowerCase()}`)));
  if (s.unknown) rows.push(row(UNKNOWN, say(lang, 'ยังไม่รู้ขนาด', 'Size not known'), '', s.unknown, 0, say(lang, 'ดูเฉพาะรายการที่ยังไม่รู้ขนาด', 'Show only the listings whose size is not known')));
  const largest = s.largest.length ? `<h4 class="largest-title">${say(lang, 'ใหญ่ที่สุดในมุมมองนี้', 'Largest in this view')}</h4>
    <ol class="largest-list">${s.largest.map(r => { const w = sizeWords(r, lang), place = where?.get(r.id) || ''; return `<li><button type="button" class="link-button" data-action="select-park" data-id="${esc(r.id)}" lang="th" translate="no">${esc(r.name)}</button> ${nw(`<span class="size-figure">${esc(w.text)}</span>`)}${place ? ` <small>${esc(place)}</small>` : ''}</li>`; }).join('')}</ol>` : '';
  return `<section class="panel-section size-section" aria-labelledby="size-title">
    <div class="section-heading">${heading('area', say(lang, 'ขนาดสวน', 'Park size'), 'size-title')}<span class="hint">${say(lang, 'ชั้นขนาดของหน้านี้เอง · รายการในยอดพื้นที่', 'this page’s own size classes · listings in area totals')}</span></div>
    <ul class="mix-list size-list" aria-label="${say(lang, 'ขนาดสวน (รายการ)', 'Park size (listings)')}">${rows.join('')}</ul>
    ${largest}
  </section>`;
}

/**
 * What the filters “ขนาด” and “มีในสวน” leave out because it is not known (js/model.js unknownUnder), said with its
 * number. {size, has, thing: {th, en} | null}; '' when neither filter hides an unknown.
 */
export function unknownNote(unknown, lang = LANG) {
  const {size = 0, has = 0, thing = null} = unknown || {}, parts = [];
  if (size) parts.push(`<span>${say(lang, `ตัวกรองขนาดแสดงเฉพาะรายการที่รู้ขนาด · อีก ${nw(`<strong class="data-number">${count(size, lang)}</strong> รายการ`)} ยังไม่รู้ขนาด จึงไม่อยู่ในผลนี้`,
    `The size filter shows listings of known size only · another ${nw(`<strong class="data-number">${count(size, lang)}</strong> ${many(size, 'listing')}`)} ${many(size, 'has', 'have')} no known size and ${many(size, 'is', 'are')} not in this result`)}</span><button type="button" class="btn quiet" data-action="filter-size" data-value="${UNKNOWN}">${say(lang, 'ดูรายการที่ยังไม่รู้ขนาด', 'See the listings of unknown size')}</button>`);
  if (has && thing) parts.push(`<span>${say(lang, `แสดงเฉพาะรายการที่แผนที่หรือหน้าเว็บของ กทม. ระบุว่ามี${thing.th} · อีก ${nw(`<strong class="data-number">${count(has, lang)}</strong> รายการ`)} ยังไม่มีแหล่งใดระบุ ซึ่งไม่ได้แปลว่าไม่มี`,
    `Showing only the listings where the map or Bangkok’s own page names it (${thing.en.toLowerCase()}) · for another ${nw(`<strong class="data-number">${count(has, lang)}</strong> ${many(has, 'listing')}`)} no source says so yet, which does not mean there is none`)}</span><button type="button" class="btn quiet" data-action="clear-filter" data-id="has">${say(lang, 'ดูทุกรายการ', 'See every listing')}</button>`);
  return parts.length ? `<div class="empty-note unknown-note" role="note">${parts.join('')}</div>` : '';
}

/* ---------- a listing ---------- */

/** The size of a listing as a chip of its card: the size, or that it is not known. */
export function sizeChip(row, lang = LANG) {
  const w = sizeWords(row, lang);
  if (!w.source) return `<span class="fact-chip is-quiet" title="${say(lang, 'แหล่งไม่ระบุขนาด และยังไม่มีขอบเขตบนแผนที่', 'No source states a size and the map has no outline yet')}">${say(lang, 'ยังไม่รู้ขนาด', 'Size not known')}</span>`;
  const title = w.source === 'official' ? say(lang, row.sizeBasis?.th || 'ขนาดตามแหล่ง', row.sizeBasis?.en || 'Size per source') : say(lang, 'วัดจากขอบเขตบน OpenStreetMap', 'Measured from the outline on OpenStreetMap');
  return `<span class="fact-chip" title="${esc(title)}">${pic('area')}${nw(esc(w.text))}</span>`;
}
/** The programme of a listing as a chip: “สวน 15 นาที”. */
export const programmeChip = (row, lang = LANG) => (row.programme ? `<span class="fact-chip" title="${say(lang, 'โครงการตามที่ทะเบียนวิจัยบันทึก', 'Programme as the research register records it')}">${pic('park')}${esc(say(lang, row.programme.th, row.programme.en))}</span>` : '');

/** Do an official size and an outline's size differ by more than `by` of the official one? */
export const sizesDiffer = (official, outline, by = 1 / 3) => Number.isFinite(official) && Number.isFinite(outline) && Math.abs(outline - official) > by * official;

/**
 * Size and grounds of a listing: its size with the source, the size class of the page, and what it is drawn with — its
 * outline (with the register's own rule for the match and the day of the map data), a circle of the stated size (said to
 * be no shape), or its point alone.
 */
export function parkShapeSection(row, meta = {}, {lang = LANG, classes = meta.size?.classes || []} = {}) {
  const g = row.grounds, G = meta.grounds || {}, mapDay = G.dataDate ? dayText(G.dataDate, lang) : '';
  const cls = classes.find(c => c.id === row.sizeClass) || null;
  const rows = [];
  const official = Number.isFinite(row.officialSqm) ? row.officialSqm : null, outline = g?.usable ? g.sqm : null;
  if (official != null) rows.push([say(lang, 'ขนาด', 'Size'), `<strong class="size-figure">${esc(sizeText(official, {lang, exact: true}))}</strong><br><span class="hint">${esc(say(lang, row.sizeBasis?.th || 'ตามแหล่ง', row.sizeBasis?.en || 'per source'))}</span>`]);
  if (outline != null && (official == null || sizesDiffer(official, outline, meta.size?.differBy))) {
    rows.push([official == null ? say(lang, 'ขนาด', 'Size') : say(lang, 'ขนาดของขอบเขตบนแผนที่', 'Size of the outline on the map'),
      `<strong class="size-figure">${esc(outlineWords(outline, lang))}</strong><br><span class="hint">${say(lang, `วัดจากขอบเขตบน OpenStreetMap${mapDay ? ` · ข้อมูลแผนที่ถึง ${mapDay}` : ''}`, `measured from the outline on OpenStreetMap${mapDay ? ` · map data to ${mapDay}` : ''}`)}</span>${
        official == null ? '' : `<br><span class="hint">${say(lang, 'สองแหล่งให้ขนาดต่างกันเกินหนึ่งในสาม จึงแสดงทั้งสองค่า', 'The two sources differ by more than a third, so both are shown')}</span>`}`]);
  }
  if (official == null && outline == null) rows.push([say(lang, 'ขนาด', 'Size'), `<span>${say(lang, 'ยังไม่รู้ขนาด', 'Size not known')}</span><br><span class="hint">${say(lang, 'แหล่งไม่ระบุขนาดที่ยืนยันหน่วยได้ และยังไม่มีขอบเขตบนแผนที่', 'No source states a size with a confirmed unit, and the map has no outline yet')}</span>`]);
  const kind = shapeKind(row);
  let shape;
  if (kind === 'grounds') {
    shape = `${osmLink(g.osm, say(lang, 'ขอบเขตจากแผนที่ OpenStreetMap', 'Outline from OpenStreetMap'))}${mapDay ? ` · ${nw(esc(say(lang, `ข้อมูลแผนที่ถึง ${mapDay}`, `map data to ${mapDay}`)))}` : ''}<br><span class="hint">${say(lang, 'เกณฑ์จับคู่ของทะเบียนวิจัย:', 'The research register’s rule for this match:')} “${esc(say(lang, g.cls.th, g.cls.en))}”</span>`;
  } else if (kind === 'circle') {
    shape = `<span>${say(lang, 'วงกลมขนาดเท่าเนื้อที่ที่แหล่งระบุ ไม่ใช่รูปจริงของสวน', 'A circle of the size the source states, not the park’s real shape')}</span><br><span class="hint">${say(lang, 'ยังไม่มีขอบเขตของสวนนี้บนแผนที่ที่ใช้ได้ · วงกลมอยู่รอบจุดที่ทะเบียนวิจัยเลือก', 'The map has no usable outline of this park yet · the circle stands round the point the register selected')}</span>`;
  } else {
    shape = `<span>${say(lang, 'ยังไม่มีขอบเขตของสวนนี้', 'No outline of this park yet')}</span>${official != null ? `<br><span class="hint">${say(lang, 'ไม่วาดวงกลมขนาดเท่าเนื้อที่ เพราะยังไม่มีจุดที่ทะเบียนวิจัยเลือก', 'No circle of the stated size is drawn: the register has not selected a point yet')}</span>` : ''}`;
  }
  if (g && !g.usable) shape += `<br><span class="hint">${say(lang, 'มีขอบเขตบน OpenStreetMap ที่ทะเบียนวิจัยยังรอตรวจ จึงยังไม่ใช้บนเว็บ:', 'An outline on OpenStreetMap is under review in the register and is not used here yet:')} ${esc(say(lang, g.cls?.th || '', g.cls?.en || ''))}</span>`;
  rows.push([say(lang, 'ขอบเขต', 'Outline'), shape]);
  return `<section class="panel-section park-shape" aria-labelledby="shape-title">
    <div class="section-heading">${heading('area', say(lang, 'ขนาดและขอบเขต', 'Size and outline'), 'shape-title')}<span class="hint">${cls ? `${esc(say(lang, cls.th, cls.en))} · ${esc(classRange(cls, classes, lang))}` : ''}</span></div>
    <dl class="facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>
  </section>`;
}

/** “ตามแผนที่ OpenStreetMap ณ 24 ธ.ค. 2569”: where a stated fact comes from, with its day. */
const perMap = (meta, lang) => say(lang, `ตามแผนที่ OpenStreetMap ณ ${dayText(meta.grounds?.dataDate || '', 'th')}`, `per OpenStreetMap as of ${dayText(meta.grounds?.dataDate || '', 'en')}`);
/** Opening hours as a reader reads them, or as the map writes them when they have more than one reading. */
function hoursHtml(raw, lang) {
  const h = hoursText(raw, lang);
  return h.plain ? esc(h.text) : `<span lang="en" translate="no">${esc(h.text)}</span> <span class="hint">${say(lang, '(ตามที่แผนที่เขียน)', '(as the map writes it)')}</span>`;
}
/** “ห้องน้ำ 10 · สนามเด็กเล่น 2”: the things the map holds, each with its count. */
const thingList = (inside, lang) => `<ul class="thing-list">${inside.map(x => `<li><span>${esc(say(lang, x.th, x.en))}</span><strong class="data-number">${count(x.n, lang)}</strong></li>`).join('')}</ul>`;

/**
 * What the park holds, as recorded: the things the map holds inside its outline (with the sentence that what the map
 * does not hold is not proof that it is not there), what the map states about it (hours, lighting, wheelchair access,
 * fee, dogs — each only when the map says so, with the day of the map data), and the register's programme and agency.
 * `opened`: the first public opening in words, when the register confirms one.
 */
export function parkQualitySection(row, meta = {}, {lang = LANG, opened = ''} = {}) {
  const g = row.grounds, G = meta.grounds || {}, mapDay = G.dataDate ? dayText(G.dataDate, lang) : '';
  const caveat = say(lang, G.limits?.th?.[1] || 'สิ่งที่แผนที่ไม่มีไม่ได้แปลว่าไม่มีจริง', G.limits?.en?.[1] || 'What the map does not hold is not proof that it is not there');
  let mapped;
  if (g?.usable && g.inside.length) mapped = `${thingList(g.inside, lang)}<p class="hint">${say(lang, 'จำนวนที่แผนที่ลงไว้ในขอบเขตของสวน', 'Counts of what is mapped inside the park’s outline')} · ${esc(caveat)}</p>`;
  else if (g?.usable) mapped = `<p class="subtle">${say(lang, 'แผนที่ยังไม่ได้ลงสิ่งเหล่านี้ไว้ในขอบเขตของสวน', 'The map holds none of these inside the park’s outline yet')}</p><p class="hint">${esc(caveat)}</p>`;
  else mapped = `<p class="subtle">${say(lang, 'ยังไม่มีขอบเขตของสวนนี้บนแผนที่ที่ใช้ได้ จึงยังนับสิ่งที่อยู่ในสวนไม่ได้', 'The map has no usable outline of this park yet, so what stands inside cannot be counted')}</p>`;
  const rows = [], city = cityBlock(row, meta, {lang, link: (u, words) => sourceLink(u, words)}), said = cityFacts(row, meta, {lang});
  if (said.hours) rows.push([say(lang, 'เวลาเปิด', 'Opening hours'), said.hours]);
  if (g?.usable && g.hours && !(row.official?.hours && sameHours(row.official.hours, g.hours))) rows.push([say(lang, said.hours ? 'เวลาเปิดบนแผนที่' : 'เวลาเปิด', said.hours ? 'Hours on the map' : 'Opening hours'), `${hoursHtml(g.hours, lang)}<br><span class="hint">${esc(perMap(meta, lang))}</span>`]);
  if (said.fee) rows.push([say(lang, 'ค่าเข้า', 'Fee'), said.fee]);
  for (const s of g?.usable ? g.stated : []) rows.push([say(lang, STATED[s.id]?.th || s.id, STATED[s.id]?.en || s.id), `${esc(say(lang, s.value.th, s.value.en))}<br><span class="hint">${esc(perMap(meta, lang))}</span>`]);
  if (row.programme) rows.push([say(lang, 'โครงการ', 'Programme'), `${esc(say(lang, row.programme.th, row.programme.en))}${row.programmeStatus ? ` · ${esc(say(lang, row.programmeStatus.th, row.programmeStatus.en))}` : ''}<br><span class="hint">${say(lang, 'ตามที่ทะเบียนวิจัยบันทึก', 'as the research register records it')}</span>`]);
  if (row.agency) rows.push([say(lang, 'หน่วยงานตามแหล่ง', 'Agency per source'), `<span lang="th" translate="no">${esc(row.agency)}</span>`]);
  if (!opened && said.opened) rows.push([say(lang, 'วันเปิด', 'Opened'), said.opened]);
  if (opened) rows.push([say(lang, 'วันเปิด', 'Opened'), `${esc(opened)}<br><span class="hint">${say(lang, 'ตามที่แหล่งระบุ', 'as the source declares')}</span>`]);
  return `<section class="panel-section park-quality" aria-labelledby="quality-title">
    <div class="section-heading">${heading('quality', city ? say(lang, 'สิ่งที่มีในสวน', 'What the park has') : say(lang, 'สิ่งที่มีในสวนตามแผนที่', 'What the map holds in the park'), 'quality-title')}<span class="hint">${city ? say(lang, 'หน้าเว็บของ กทม. และแผนที่', 'Bangkok’s own page and the map') : mapDay ? `OpenStreetMap · ${esc(mapDay)}` : 'OpenStreetMap'}</span></div>
    ${city}${city ? `<h4 class="offer-source">${say(lang, `ตามแผนที่ OpenStreetMap${mapDay ? ` ${mapDay}` : ''}`, `Per OpenStreetMap${mapDay ? `, ${mapDay}` : ''}`)}</h4>` : ''}
    ${mapped}
    ${rows.length ? `<dl class="facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}
  </section>`;
}
/** A link to the page a fact was read from; '' for an address the page will not open. */
const sourceLink = (url, words) => { const u = safeURL(url); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(words)}</a>` : ''; };
const STATED = Object.freeze({wheelchair: {th: 'รถเข็น', en: 'Wheelchair'}, lit: {th: 'ไฟส่องสว่าง', en: 'Lighting'}, fee: {th: 'ค่าเข้า', en: 'Fee'}, dog: {th: 'สุนัข', en: 'Dogs'}});

/**
 * The card of a park on the map that the register does not list: its name when the map has one, its kind, its size
 * (measured from the outline), what the map holds inside, its hours when the map states them — and that nobody has
 * checked it is open to the public, so it is not counted with the register's parks.
 */
export function mapParkCard(x, meta = {}, lang = LANG) {
  const name = lang === 'en' ? x.nameEn || x.name : x.name || x.nameEn, other = lang === 'en' ? (x.nameEn && x.name ? x.name : '') : x.name && x.nameEn ? x.nameEn : '';
  const limits = meta.grounds?.limits || {};
  const caveat = say(lang, 'ยังไม่ได้ตรวจว่าเปิดให้คนทั่วไปใช้ จึงไม่นับรวมกับสวนในทะเบียน', 'Not yet checked for public use, so it is not counted with the register’s parks');
  const notProof = say(lang, limits.th?.[1] || 'สิ่งที่แผนที่ไม่มีไม่ได้แปลว่าไม่มีจริง', limits.en?.[1] || 'What the map does not hold is not proof that it is not there');
  const day = meta.grounds?.dataDate ? dayText(meta.grounds.dataDate, lang) : '';
  return `<div class="popup-card map-park-card"><p class="eyebrow">${say(lang, 'สวนบนแผนที่ที่ยังไม่อยู่ในทะเบียน', 'A park on the map that the register does not list')}</p>
    <h3${name && /[ก-๙]/.test(name) ? ' lang="th" translate="no"' : ''}>${name ? esc(name) : say(lang, 'ไม่มีชื่อบนแผนที่', 'No name on the map')}</h3>${other ? `<p class="popup-branch"${/[ก-๙]/.test(other) ? ' lang="th" translate="no"' : ' lang="en"'}>${esc(other)}</p>` : ''}
    <p class="popup-meta">${esc(say(lang, x.kind?.th || 'สวน', x.kind?.en || 'Park'))} · ${nw(esc(outlineWords(x.sqm, lang)))}</p>
    ${x.inside.length ? `<p class="popup-things">${say(lang, 'ตามแผนที่มี', 'On the map:')} ${x.inside.map(t => nw(`${esc(say(lang, t.th, t.en))} <strong class="data-number">${count(t.n, lang)}</strong>`)).join(' · ')}</p>` : ''}
    ${x.hours ? `<p class="popup-hours">${say(lang, 'เวลาเปิด', 'Opening hours')}: ${hoursHtml(x.hours, lang)}</p>` : ''}
    <p class="hint">${esc(caveat)} · ${esc(notProof)}</p>
    <p class="hint">${osmLink(x.osm, 'OpenStreetMap')}${day ? ` · ${esc(day)}` : ''} · © OpenStreetMap contributors</p></div>`;
}

/** The place a listing stands in, for a list of many provinces: “กรุงเทพมหานคร” / “Bangkok”. */
export const provinceWord = (code, lang = LANG) => { const p = provinceByCode(code); return p ? (lang === 'en' ? p.en : p.th) : ''; };
