/**
 * Park · children aged 0–14 in the area: the shared population files Administrative Area publishes on the same Pages
 * site, read with the shared trend module (citymeter-shell, js/shell/trend.js) the way every demo reads a series.
 * Context for the area, never a figure about a park: the files count people in the civil register, not visitors, users
 * or demand. No file is read from production, and none is copied into this repository.
 *
 * One pack per province (`<CODE>.json`, citymeter-trend-pack/1), each measure holding the country, the province and its
 * districts (`TH.json` holds the country alone). This view reads the country and the province — the levels this page
 * opens:
 *   population-age-0-14     the line, with the module's pieces (question, sentence, chart, badge, table, chips)
 *   population-age-15-59    with the next measure, the denominator of the share: the three age groups add up to the
 *   population-age-60-plus  people with an age in the register (Administrative Area DATA_METHOD §16)
 * One sentence follows the line: the share of children aged 0–14 in the latest month where all three are measured and in
 * the same month a year earlier, the change in percentage points. A month any group lacks has no share.
 * Shown on the country overview and on a province, each against the area above it, under a heading that names it the
 * area's context (no caveat on screen: what the files count is in DATA_METHOD.md behind “วิธีนับ”); the view's one
 * provenance line names the files' source (`trendSource`).
 */
import {summaryText, chartHtml, badgeHtml, tableHtml, chipsHtml, chipsOf, direction, periodLabel, dateLabel, isMeasured, trendFromPack, TREND_SCHEMA} from './shell/trend.js';

/**
 * Where Administrative Area publishes the population files, relative to this page as every data fetch is: the demos
 * stand side by side on the CityMETER Pages site and on GitHub Pages.
 */
export const CONTEXT_BASE = '../administrativearea/data/trend/population-pack/';
/** The measures this view reads: the 0–14 line, and the two other age groups for the share. */
export const MEASURES = Object.freeze({
  young: {id: 'population-age-0-14'},
  working: {id: 'population-age-15-59'},
  older: {id: 'population-age-60-plus'},
});

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** The trend address of the page's selection: the province code the reader chose, else the country. */
export const trendAt = ({province = ''} = {}) => province || 'TH';

/** The province file a place reads from (the country reads TH). */
export const provinceOf = at => (!at || at === 'TH' ? 'TH' : String(at).split('/')[0]);
/** The URL of the population pack of a place: one file for the three measures. */
export const contextFile = at => `${CONTEXT_BASE}${provinceOf(at)}.json`;
/** The three measures of a place out of its pack (citymeter-trend-pack/1), by key; a measure the pack lacks is null. */
export const contextDocs = pack => Object.fromEntries(Object.entries(MEASURES).map(([key, m]) => [key, trendFromPack(pack, m.id)]));

/** A file is usable when it is the contract and names the measure this view expects. */
export const validTrend = (doc, id) => doc?.schema === TREND_SCHEMA && doc.measure?.id === id && Boolean(doc.areas) && typeof doc.areas === 'object';

/** Ten years where the area's latest definition holds ten, else every month. */
export function defaultChip(doc, at) {
  return chipsOf(doc, at).includes('10y') ? '10y' : 'all';
}
const chipFor = (doc, at, chip) => (chip && chipsOf(doc, at).includes(chip) ? chip : defaultChip(doc, at));

/** The share of children aged 0–14 among the people with an age, for one month; null when a group is not measured. */
export function shareAt(docs, at, period) {
  const value = key => {
    const p = (docs?.[key]?.areas?.[at] || []).find(q => q[0] === period);
    return p && isMeasured(p[2]) && Number.isFinite(p[1]) ? p[1] : null;
  };
  const young = value('young'), working = value('working'), older = value('older');
  if (young === null || working === null || older === null || young + working + older <= 0) return null;
  const withAge = young + working + older;
  return {period, young, withAge, pct: (young / withAge) * 100};
}

/** The latest month with a share, and the same month a year earlier when it has one too. */
export function shareReading(docs, at) {
  const series = docs?.young?.areas?.[at] || [];
  for (let i = series.length - 1; i >= 0; i--) {
    const now = shareAt(docs, at, series[i][0]);
    if (!now) continue;
    const [y, m] = now.period.split('-');
    return {now, before: shareAt(docs, at, `${Number(y) - 1}-${m}`)};
  }
  return null;
}

const one = v => (Math.round(v * 10) / 10).toFixed(1);
const signed = v => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${one(Math.abs(v))}`;

/** The share sentence in the page's language; empty when the place has no month with all three groups measured. */
export function shareText(reading, at, {lang = 'th', nameOf = a => a} = {}) {
  if (!reading) return '';
  const e = lang === 'en';
  const {now, before} = reading;
  const head = e
    ? `${nameOf(at, lang)} · children aged 0–14 were ${one(now.pct)}% of the people with an age in the register (${periodLabel(now.period, lang)})`
    : `${nameOf(at, lang)} · เด็กอายุ 0–14 ปีเป็น ${one(now.pct)}% ของคนที่มีอายุในทะเบียน (${periodLabel(now.period, lang)})`;
  if (!before) return head;
  const points = Math.round(now.pct * 10) / 10 - Math.round(before.pct * 10) / 10;
  return e
    ? `${head} · the same month a year earlier ${one(before.pct)}% (${signed(points)} percentage points)`
    : `${head} · เดือนเดียวกันปีก่อน ${one(before.pct)}% (${signed(points)} จุด)`;
}

/**
 * The reading of one place: the 0–14 line with the module's pieces, then the share sentence. Empty when the file holds
 * no measured month for the place (the section is then left out, never drawn empty).
 */
export function trendBlocks(docs, at, {chip = '', t = '', nameOf = a => a, lang = 'th'} = {}) {
  const doc = docs?.young;
  if (!validTrend(doc, MEASURES.young.id) || !(doc.areas[at] || []).some(p => isMeasured(p[2]))) return '';
  const e = lang === 'en';
  const c = chipFor(doc, at, chip);
  const question = e ? doc.display?.questionEn : doc.display?.question;
  const share = shareText(shareReading(docs, at), at, {lang, nameOf});
  return `<div class="trend" data-schema="${TREND_SCHEMA}" data-measure="${esc(doc.measure.id)}" data-scale="${esc(doc.display?.scale || 'landometer-series-10-v8')}">`
    + (question ? `<p class="trend-question">${esc(question)}</p>` : '')
    + `<p class="trend-summary">${esc(summaryText(doc, at, {chip: c, lang, nameOf}))}</p>`
    + chartHtml(doc, at, {chip: c, lang, nameOf, t})
    + badgeHtml(direction(doc, at, {chip: c}), {lang})
    + (share ? `<p class="trend-share">${esc(share)}</p>` : '')
    + `<details class="trend-table-fold"><summary>${e ? 'Show as a table' : 'ดูเป็นตาราง'}</summary>${tableHtml(doc, at, {chip: c, lang, nameOf})}</details>`
    + chipsHtml(doc, at, {chip: c, lang})
    + '</div>';
}

/** The files' source as one part of the view's provenance line, in the page's language (the date they were read). */
export function trendSource(doc, lang = 'th') {
  const read = dateLabel(doc.source.retrievedAt, lang);
  return lang === 'en'
    ? `people by age: civil register (CityMETER production) via CityMETER Administrative Area, read ${read}`
    : `คนตามอายุ: ทะเบียนราษฎร (CityMETER production) ผ่าน CityMETER Administrative Area อ่าน ${read}`;
}
