/**
 * Park · what a park offers (release 0.3.0): toilets, a playground, a running path, opening hours, an entrance fee — said
 * by two sources that are never mixed up: what OpenStreetMap holds inside the park's outline (row.grounds.inside, a
 * count of marks), and what Bangkok's own page about the park states (row.official, words of the city). Pure: no DOM, no map.
 *
 * Neither source can say “no”: what is not written is not proof that it is not there, and every list says so. No score,
 * no grade, no order of merit.
 */
import {LANG, esc, nw, say, many, dayText, heading} from './html.js';
import {hoursText} from './size.js';

const NUMBER = {th: new Intl.NumberFormat('th-TH'), en: new Intl.NumberFormat('en-US')};
const count = (n, lang) => (NUMBER[lang] || NUMBER.th).format(n);

/** Does the city's own page about the park say that this is there? */
export const saidByCity = (row, thing) => Boolean(row?.official?.has.some(x => x.id === thing));
/** Does the map hold this inside the park's outline? Only a listing with an outline the register marks for use can say yes. */
export const onTheMap = (row, thing) => Boolean(row?.grounds?.usable && row.grounds.inside.some(x => x.id === thing));
/** Either source says it is there. */
export const hasThing = (row, thing) => onTheMap(row, thing) || saidByCity(row, thing);
/** Some source says something of what the park offers. */
export const isDescribed = row => Boolean((row?.grounds?.usable && row.grounds.inside.length) || row?.official?.has.length);

/** Opening hours the page can compare: {open, close, always} in minutes after midnight; null for anything with another reading. */
export function hoursSpan(raw) {
  const value = String(raw || '').trim();
  if (value === '24/7') return {open: 0, close: 1440, always: true};
  const m = /^(?:Mo-Su\s+)?(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const open = +m[1] * 60 + +m[2], close = +m[3] * 60 + +m[4];
  return close > open && close <= 1440 ? {open, close, always: false} : null;
}
/** The hours of a listing: the city's page first, else the map's. */
export const hoursOf = row => row?.official?.hours || (row?.grounds?.usable ? row.grounds.hours : '') || '';

export const EARLY = 6 * 60, LATE = 20 * 60;
/**
 * What the listings of a view offer: for each thing how many of them have it by either source, how many are described at
 * all, and how the hours that are known fit a morning (open by 06:00) and an evening (open until 20:00 or later).
 */
export function offerSummary(rows, things = []) {
  const n = new Map(things.map(x => [x.id, 0]));
  let described = 0, known = 0, early = 0, late = 0, always = 0, city = 0;
  for (const r of rows) {
    if (isDescribed(r)) described++;
    if (r.official) city++;
    for (const x of things) if (hasThing(r, x.id)) n.set(x.id, n.get(x.id) + 1);
    const span = hoursSpan(hoursOf(r));
    if (!span) continue;
    known++;
    if (span.always) always++;
    if (span.open <= EARLY) early++;
    if (span.close >= LATE) late++;
  }
  return {total: rows.length, described, city, hours: {known, early, late, always},
    things: things.map((x, i) => ({...x, order: i, n: n.get(x.id)})).filter(x => x.n).sort((a, b) => b.n - a.n || a.order - b.order)};
}

const NOT_PROOF = {th: 'สิ่งที่ยังไม่มีแหล่งใดระบุ ไม่ได้แปลว่าไม่มี', en: 'What no source states yet is not proof that it is not there'};

/** The parks of a view by what they offer; a press shows only those. '' where no source says anything here. */
export function offerSection(s, {lang = LANG, limit = 8} = {}) {
  if (!s?.things.length) return '';
  const top = s.things[0].n, H = s.hours, parks = n => many(n, 'listing');
  const rows = s.things.slice(0, limit).map(x => `<li><button type="button" class="mix-row" data-action="filter-has" data-value="${esc(x.id)}" title="${esc(say(lang, `ดูเฉพาะที่มี${x.th}`, `Show only with: ${x.en.toLowerCase()}`))}"><span class="mix-label"><span>${esc(say(lang, x.th, x.en))}</span></span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill size-fill" style="width:${Math.max(3, Math.round((x.n / top) * 100))}%"></span></span>
      <span class="mix-value data-number">${count(x.n, lang)}</span></button></li>`);
  const day = H.known ? `<p class="offer-hours">${say(lang,
    `รู้เวลาเปิด ${nw(`<strong class="data-number">${count(H.known, lang)}</strong> รายการ`)}: เปิดตั้งแต่ 06:00 น. หรือเช้ากว่า ${nw(`<strong class="data-number">${count(H.early, lang)}</strong>`)} · ปิด 20:00 น. หรือดึกกว่า ${nw(`<strong class="data-number">${count(H.late, lang)}</strong>`)}${H.always ? ` · ในนี้เปิดตลอด 24 ชั่วโมง ${nw(`<strong class="data-number">${count(H.always, lang)}</strong>`)}` : ''}`,
    `Opening hours known for ${nw(`<strong class="data-number">${count(H.known, lang)}</strong> ${parks(H.known)}`)}: open by 06:00 ${nw(`<strong class="data-number">${count(H.early, lang)}</strong>`)} · open until 20:00 or later ${nw(`<strong class="data-number">${count(H.late, lang)}</strong>`)}${H.always ? ` · of these open 24 hours ${nw(`<strong class="data-number">${count(H.always, lang)}</strong>`)}` : ''}`)}</p>` : '';
  return `<section class="panel-section offer-section" aria-labelledby="offer-title">
    <div class="section-heading">${heading('quality', say(lang, 'สิ่งที่มีในสวน', 'What the parks have'), 'offer-title')}<span class="hint">${say(lang, 'รายการที่แผนที่หรือหน้าเว็บของ กทม. ระบุ', 'listings, per the map or Bangkok’s own pages')}</span></div>
    <ul class="mix-list size-list" aria-label="${say(lang, 'สิ่งที่มีในสวน (รายการ)', 'What the parks have (listings)')}">${rows.join('')}</ul>
    ${day}
    <p class="hint">${say(lang, `มีข้อมูลเรื่องนี้ ${count(s.described, lang)} จาก ${count(s.total, lang)} รายการ`, `Described for ${count(s.described, lang)} of ${count(s.total, lang)} ${parks(s.total)}`)} · ${say(lang, NOT_PROOF.th, NOT_PROOF.en)}</p>
  </section>`;
}

/** “ตามหน้าเว็บของ กทม. ณ 25 ธ.ค. 2569”: where a stated fact comes from, with the day it was read. */
const perCity = (O, lang) => say(lang, `ตามหน้าเว็บของ กทม. ณ ${dayText(O?.readOn || '', 'th')}`, `per Bangkok’s own page, read ${dayText(O?.readOn || '', 'en')}`);
/** The source part of a provenance line. */
export const citySource = (meta, lang = LANG) => (meta?.official?.readOn
  ? say(lang, `หน้าสวนของกรุงเทพมหานคร ${dayText(meta.official.readOn, 'th')}`, `Bangkok’s own park pages, ${dayText(meta.official.readOn, 'en')}`) : '');

/** What the city's page states about one park, as HTML: the things, or that the page names none. '' for a park it does not list. */
export function cityBlock(row, meta = {}, {lang = LANG, link = () => ''} = {}) {
  const o = row?.official, O = meta.official || {};
  if (!o) return '';
  const chip = x => `<li><span>${esc(say(lang, x.th, x.en))}</span>${x.detail ? `<small>${esc(say(lang, x.detail.th, x.detail.en))}</small>` : ''}</li>`;
  const page = link(o.url, say(lang, 'ดูหน้าของ กทม.', 'See Bangkok’s page'));
  return `<h4 class="offer-source">${say(lang, 'ตามหน้าเว็บของ กทม.', 'Per Bangkok’s own page')}</h4>${o.has.length
    ? `<ul class="thing-list">${o.has.map(chip).join('')}</ul>`
    : `<p class="subtle">${say(lang, 'หน้าเว็บยังไม่ได้บอกสิ่งอำนวยความสะดวกของสวนนี้', 'The page names no facilities of this park yet')}</p>`}
    <p class="hint">${say(lang, `อ่านเมื่อ ${dayText(O.readOn || '', 'th')}`, `Read ${dayText(O.readOn || '', 'en')}`)}${page ? ` · ${page}` : ''}</p>`;
}

/** The rows a listing adds from the city's page: hours, fee, opening day — each with its source and day. */
export function cityFacts(row, meta = {}, {lang = LANG} = {}) {
  const o = row?.official, out = {};
  if (!o) return out;
  const per = `<br><span class="hint">${esc(perCity(meta.official, lang))}</span>`;
  if (o.hours) {
    const words = hoursText(o.hours, lang).text;
    out.hours = `${esc(o.everyDay ? words : words.replace(/^(ทุกวัน|Daily) /, ''))}${per}`;
  }
  if (o.fee) out.fee = `${esc(say(lang, o.fee.th, o.fee.en))}${per}`;
  if (o.opened) out.opened = `${esc(dayText(o.opened, lang))}${per}`;
  return out;
}
/** Do the two sources give the same hours? */
export const sameHours = (a, b) => { const x = hoursSpan(a), y = hoursSpan(b); return Boolean(x && y && x.open === y.open && x.close === y.close); };
