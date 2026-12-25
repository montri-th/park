/**
 * Park · the small pieces every panel writes with: escaping, numbers, dates, a pictogram, a heading. Pure.
 * Thai is the source text of the page (js/lang.js); `say` picks the words of a view that is written in both languages
 * in code — the views with names from the shared outlines and with sizes, whose units differ by language.
 */
import {LANG} from './shell/i18n.js';

const NUMBER = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const num = n => NUMBER.format(n);
/** Whole-number share; a non-zero part never prints as 0% ("<1%"). */
export const pct = (part, whole) => (!whole ? '—' : part && Math.round((part / whole) * 100) === 0 ? '<1%' : `${NUMBER.format(Math.round((part / whole) * 100))}%`);
/** A number and its unit never split across lines in running text. */
export const nw = html => `<span class="nowrap">${html}</span>`;
/** A decorative pictogram of the approved subset (js/navigation.js PICTOGRAM_CONTRACT); the text carries the meaning. */
export const pic = (kind, cls = '') => `<i class="${cls ? `${cls} ` : ''}pictogram pic-${esc(kind)}" aria-hidden="true"></i>`;
export const heading = (kind, text, id = '') => `<h3${id ? ` id="${esc(id)}"` : ''}>${pic(kind)}${esc(text)}</h3>`;
/** The words of the page's language: Thai, or English on an English page. */
export const say = (lang, th, en) => (lang === 'en' ? en : th);
/** 1 → `one`, else `many` (English plurals of the views written in code). */
export const many = (n, one, more = `${one}s`) => (Number(n) === 1 ? one : more);
export {LANG};

const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** “13 พ.ย. 2569” (Buddhist era); anything that is not a day is returned as it is. */
export function thaiDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return iso || '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y + 543}`;
}
/** A day in the page's language: “24 ธ.ค. 2569” · “24 Dec 2026”. */
export function dayText(iso, lang = LANG) {
  if (lang !== 'en') return thaiDate(iso);
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return iso || '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS_EN[m - 1]} ${y}`;
}
/** A month in the page's language: “พ.ย. 2569” · “Nov 2026” (from YYYY-MM). */
export function monthText(month, lang = LANG) {
  const m = /^(\d{4})-(\d{2})/.exec(month || '');
  if (!m) return month || '';
  return lang === 'en' ? `${MONTHS_EN[+m[2] - 1]} ${m[1]}` : `${MONTHS[+m[2] - 1]} ${+m[1] + 543}`;
}
