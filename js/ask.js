/**
 * Contextual outbound actions: the next question a reader has at each view, answered outside the demo.
 *
 *  - ถาม Google AI — Google Search with a question written for the view: a park (opening hours now, what is there,
 *    fees, getting there), a province (which public parks are there), or the country overview (new parks). Google
 *    answers at the top of the results (AI Overview) and its AI Mode tab carries the question on. Never a link straight
 *    into AI Mode (`udm=50`): Google stops one that comes from another site at “Continue with this search?” (measured on
 *    CityMETER · Hotel 0.3.3 for long and short questions, with or without a referrer);
 *  - Street View — only where the view has a point the register selected, and labelled as near that point by its kind
 *    (the reference point inside the park's area, or the point of the official map): never an entrance;
 *  - Google Maps — a search by the park's name + the district the source declares + the province (or "สวนสาธารณะ" +
 *    the province).
 *
 * Pure: builds labels and https URLs from public names only (no user data, no internal ids). The Google names on the
 * buttons say where the answers come from.
 */
import {LANG, englishName} from './shell/i18n.js';

// An English page asks in English, with the English names the data gives (js/lang.js); the button labels are
// translated by js/shell/i18n.js like the rest of the page.
const enc = encodeURIComponent;
export const googleAskURL = q => `https://www.google.com/search?q=${enc(q)}`;
export const mapsSearchURL = q => `https://www.google.com/maps/search/?api=1&query=${enc(q)}`;
export const streetViewURL = (lat, lon) => (Number.isFinite(lat) && Number.isFinite(lon)
  ? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lon.toFixed(6)}` : '');

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const join = (...parts) => clean(parts.filter(Boolean).join(' '));
/**
 * ctx: {kind: 'park'|'area'|'overview', row?, area?: {place, province}, province?, point?: {lat, lon}}
 * → [{id, label, href, note}] in display order (only the actions that apply).
 */
export function contextActions(ctx = {}, lang = LANG) {
  if (lang === 'en') return contextActionsEnglish(ctx);
  const out = [];
  const add = (id, label, href, note = '') => { if (href) out.push({id, label, href, note}); };
  if (ctx.kind === 'park' && ctx.row) {
    const r = ctx.row, name = clean(r.name), where = join(r.district, ctx.area?.province);
    add('ai', 'ถาม Google AI', googleAskURL(`${join(name, where ? `(${where})` : '')} เปิดให้เข้าวันและเวลาใด มีค่าเข้าไหม ในสวนมีอะไรบ้าง และเดินทางไปอย่างไร`));
    add('maps', 'Google Maps', mapsSearchURL(join(name, r.district, ctx.area?.province)));
  } else if (ctx.kind === 'area' && ctx.area) {
    add('ai', 'ถาม Google AI', googleAskURL(`สวนสาธารณะใน${clean(ctx.area.place)} มีที่ไหนบ้าง ที่ไหนเปิดให้เข้าฟรี และมีสวนใหม่เปิดที่ไหน`));
    add('maps', 'Google Maps', mapsSearchURL(`สวนสาธารณะ ${clean(ctx.area.place)}`));
  } else if (ctx.kind === 'overview') {
    add('ai', 'ถาม Google AI', googleAskURL('สวนสาธารณะในประเทศไทยล่าสุด มีสวนใหม่เปิดหรือประกาศสร้างที่ไหนบ้าง'));
  }
  const p = ctx.point;
  if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) add('streetview', streetViewLabel(p), streetViewURL(p.lat, p.lon));
  return out;
}

/** “Street View ใกล้จุดอ้างอิง” — the button says which of the register's selected points it opens at (the English page translates it). */
const streetViewLabel = p => (p.kind === 'official' ? 'Street View ใกล้จุดตามแผนที่ทางการ' : 'Street View ใกล้จุดอ้างอิง');

/** The same actions for an English page: English questions, English names where the data has them. */
function contextActionsEnglish(ctx = {}) {
  const out = [], N = s => englishName(clean(s));
  const add = (id, label, href) => { if (href) out.push({id, label, href, note: ''}); };
  if (ctx.kind === 'park' && ctx.row) {
    const r = ctx.row, name = clean(r.nameEn) || N(r.name), where = [clean(r.district), N(ctx.area?.province)].filter(Boolean).join(', ');
    add('ai', 'ถาม Google AI', googleAskURL(`${name}${where ? ` (${where})` : ''}: what are its opening days and hours, is there an entrance fee, what is in the park, and how do I get there?`));
    add('maps', 'Google Maps', mapsSearchURL(join(clean(r.name), r.district, N(ctx.area?.province))));
  } else if (ctx.kind === 'area' && ctx.area) {
    const place = N(ctx.area.place);
    add('ai', 'ถาม Google AI', googleAskURL(`Public parks in ${place}: where are they, which are free to enter, and where have new parks opened?`));
    add('maps', 'Google Maps', mapsSearchURL(`public park ${place}`));
  } else if (ctx.kind === 'overview') {
    add('ai', 'ถาม Google AI', googleAskURL('Public parks in Thailand: where have new parks opened or been announced lately?'));
  }
  const p = ctx.point;
  if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) add('streetview', streetViewLabel(p), streetViewURL(p.lat, p.lon));
  return out;
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** The action bar (icon + short label). '' when nothing applies. */
export function actionBar(ctx) {
  const list = contextActions(ctx);
  if (!list.length) return '';
  return `<div class="ask-bar" role="group" aria-label="ค้นต่อใน Google">${list.map(a => `<a class="ask-link ask-${esc(a.id)}" href="${esc(a.href)}" target="_blank" rel="noopener noreferrer"${a.note ? ` title="${esc(a.note)}"` : ''}><i class="pictogram pic-${a.id === 'ai' ? 'ai' : a.id === 'streetview' ? 'streetview' : 'maps'}" aria-hidden="true"></i><span>${esc(a.label)}</span></a>`).join('')}</div>`;
}
