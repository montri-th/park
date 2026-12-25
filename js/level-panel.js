/**
 * Park · the panel of จังหวัด → เขต/อำเภอ → แขวง/ตำบล (release 0.2.0), as HTML strings. Pure: no DOM, no map.
 *
 * The ranked list, the head of an open area and the words for an area with no listing are the shared module's
 * (citymeter-shell js/shell/subareas.js); what is the page's own stands round them: the register's two numbers, the
 * known size, ground per person, the parks on the map beside the register, the listings whose district or subdistrict
 * cannot be said yet — listed by name, never only counted — and, for a province the page has it for, the table of every
 * district by known park ground per registered person.
 *
 * Written in both languages here (`lang`): the names come in both languages from the outlines' own file.
 */
import {esc, num, nw, heading, say, many, monthText, LANG} from './html.js';
import {parkList, headlinePair, provenance} from './panel.js';
import {firstPicture, sizeSection, unknownNote} from './facts-panel.js';
import {offerSection} from './offer.js';
import {sizeText, perPersonText} from './size.js';
import {provinceByCode} from './model.js';
import {areaName, boundaryText, levelWord, subareaHead, subareaListHtml} from './shell/subareas.js';

const EN = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});
const count = (n, lang) => (lang === 'en' ? EN.format(n) : num(n));
const unitWord = (lang, n = 2) => say(lang, 'รายการ', many(n, 'listing'));
const provinceName = (code, lang) => { const p = provinceByCode(code); return p ? (lang === 'en' ? p.en : p.th) : ''; };
/** The area a level divides: its open district, else the province. */
const placeName = (level, lang) => (level.above ? areaName(level.above, lang) : provinceName(level.province, lang));

/** The ranked list of a level (the districts of the province, or the subdistricts of the open district): the shared module's. */
export const levelListHtml = (level, {lang = LANG, selected = ''} = {}) => subareaListHtml({areas: level.areas, countOf: level.n, total: level.total, unplaced: level.unplaced, colorOf: level.colorOf, unit: unitWord(lang), lang,
  action: level.level === 'S' ? 'select-subarea' : 'select-district', selected, id: level.level === 'S' ? 'subdistricts' : 'districts',
  title: say(lang, `${levelWord(level.level, level.province)}ใน${placeName(level, lang)}`, `${levelWord(level.level, '', 'en').replace(/^./, c => c.toUpperCase())}s of ${placeName(level, lang)}`)});

/**
 * The listings of the area above that stand in no area of this level, by name: a listing with a district and no point
 * the register selected counts in its district and is listed here, under it — “ยังระบุแขวงไม่ได้”. '' when every listing
 * has a place.
 */
export function unplacedSection(level, {lang = LANG, limit = 30} = {}) {
  const rows = level?.unplacedRows || [];
  if (!rows.length) return '';
  const word = levelWord(level.level, level.province, lang), u = level.unplacedWhy || level.unplaced, extra = level.unplacedExtra || 0;
  const why = [u.noPoint && say(lang, `ยังไม่มีจุดที่ทะเบียนวิจัยเลือก ${count(u.noPoint, lang)}`, `no selected point yet: ${count(u.noPoint, lang)}`),
    u.conflict && say(lang, `จุดอยู่คนละ${levelWord('D', level.province)}กับที่แหล่งระบุ ${count(u.conflict, lang)}`, `point in another district than the source states: ${count(u.conflict, lang)}`),
    u.outside && say(lang, `จุดอยู่นอกขอบเขต ${count(u.outside, lang)}`, `point outside the outlines: ${count(u.outside, lang)}`)].filter(Boolean).join(' · ');
  // The list above counts the listings an area total adds; the ones no total adds stand here too, and are said apart.
  const apart = extra ? say(lang, ` · ในจำนวนนี้ ${count(extra, lang)} รายการไม่นับเพิ่มในยอดพื้นที่`, ` · ${count(extra, lang)} of them ${many(extra, 'is', 'are')} not added to an area total`) : '';
  return `<section class="panel-section unplaced-section"><div class="section-heading">${heading('park', say(lang, `ยังระบุ${word}ไม่ได้`, `${word[0].toUpperCase()}${word.slice(1)} not known yet`))}<span class="hint">${count(rows.length, lang)} ${unitWord(lang, rows.length)}</span></div>
    <p class="hint">${say(lang, `นับใน${placeName(level, lang)}ตามที่แหล่งระบุ`, `Counted in ${placeName(level, lang)}, as the source states`)}${why ? ` · ${esc(why)}` : ''}${apart}</p>
    ${parkList(rows.slice(0, limit))}${rows.length > limit ? `<p class="hint">${say(lang, `+ อีก ${count(rows.length - limit, lang)} รายการในตาราง`, `+ ${count(rows.length - limit, lang)} more in the table`)}</p>` : ''}</section>`;
}

/** While the outlines of a province are on their way, or when they did not arrive. */
export function levelStateHtml(state, province, lang = LANG) {
  if (state === 'loading') return `<p class="hint level-state" aria-busy="true">${say(lang, `กำลังอ่านขอบเขต${levelWord('D', province)}ของ${provinceName(province, lang)}`, `Reading the districts of ${provinceName(province, lang)}`)}</p>`;
  if (state === 'failed') return `<p class="hint level-state">${say(lang, `อ่านขอบเขต${levelWord('D', province)}ไม่ได้ในตอนนี้ จึงแสดงเฉพาะระดับจังหวัด`, 'The district outlines cannot be read right now: the province level is shown alone')}</p>`;
  return '';
}

/**
 * Every district of a province by known park ground per registered person (js/levels.js capacityTable): an inference,
 * a lower bound, compared with nothing. The universe is named in the heading; a district without a known size, or
 * without a number of people, keeps its row and says what is missing — never a zero, never a rank.
 */
export function capacityTableHtml(table, {lang = LANG, province = '', month = ''} = {}) {
  if (!table?.length) return '';
  const word = levelWord('D', province, lang), name = provinceName(province, lang), ranked = table.filter(t => t.perPerson != null);
  const row = (t, i) => {
    const place = areaName(t.area, lang), has = t.perPerson != null;
    const basis = t.known
      ? `<small>${nw(say(lang, `อย่างน้อย ${esc(sizeText(t.sqm, {lang}))}`, `at least ${esc(sizeText(t.sqm, {lang}))}`))} ${nw(say(lang, `รู้ขนาด ${count(t.known, lang)} จาก ${count(t.total, lang)} รายการ`, `${count(t.known, lang)} of ${count(t.total, lang)} ${many(t.total, 'listing')} sized`))}</small>`
      : `<small>${t.total ? say(lang, `ยังไม่รู้ขนาดของ ${count(t.total, lang)} รายการ`, `size of ${count(t.total, lang)} ${many(t.total, 'listing')} not known`) : say(lang, 'ยังไม่มีรายการที่ระบุได้', 'no listing placed here yet')}</small>`;
    return `<tr><td class="num">${has ? count(i + 1, lang) : '—'}</td>
      <td><button type="button" class="link-button" data-action="select-district" data-id="${esc(t.area.code)}"${lang === 'en' && !t.area.nameEn ? ' lang="th" translate="no"' : ''}>${esc(lang === 'en' ? place : t.area.name)}</button><small>${t.people ? nw(`${count(t.people, lang)} ${say(lang, 'คน', 'people')}`) : say(lang, 'ยังไม่มีจำนวนคน', 'people not known')}</small></td>
      <td class="num">${has ? `<strong class="size-figure">${esc(perPersonText(t.perPerson, lang))}</strong>` : '<span class="hint">—</span>'}${basis}</td></tr>`;
  };
  return `<section class="panel-section capacity-section" aria-labelledby="capacity-title">
    <div class="section-heading">${heading('people', say(lang, `พื้นที่สวนที่รู้ขนาดต่อคน ราย${word}`, `Known park ground per person, by ${word}`), 'capacity-title')}<span class="hint">${say(lang, `ทั้ง ${count(table.length, lang)} ${word}ของ${name}`, `all ${count(table.length, lang)} ${word}s of ${name}`)}</span></div>
    <p class="capacity-note"><span class="evidence-chip">${say(lang, 'ข้อสรุปจากข้อมูล (Inference)', 'Inference from the data')}</span> ${say(lang, `อย่างน้อย: นับเฉพาะรายการที่รู้ขนาด หารด้วยคนในทะเบียนราษฎร${month ? ` ${monthText(month, 'th')}` : ''} · จัดอันดับ ${count(ranked.length, lang)} ${word}ที่รู้ขนาด`, `At least: only listings of known size are added, divided by registered residents${month ? ` (${monthText(month, 'en')})` : ''} · ${count(ranked.length, lang)} ${word}s with a known size are ranked`)}</p>
    <div class="capacity-scroll"><table class="capacity-table">
      <thead><tr><th scope="col" class="num">${say(lang, 'อันดับ', 'Rank')}</th><th scope="col">${esc(say(lang, `${word} · คนในทะเบียนราษฎร`, `${word[0].toUpperCase() + word.slice(1)} · registered residents`))}</th><th scope="col" class="num">${say(lang, 'ตร.ม. ต่อคน · ขนาดที่รู้', 'sq m per person · known size')}</th></tr></thead>
      <tbody>${table.map(row).join('')}</tbody></table></div>
  </section>`;
}

/** What a province shows of its districts: the ranked list, the listings whose district cannot be said, and the table of ground per person. */
export function provinceLevels({level = null, state = '', province = '', capacity = null, month = '', lang = LANG} = {}) {
  if (!level) return levelStateHtml(state, province, lang);
  return `${levelListHtml(level, {lang})}${unplacedSection(level, {lang})}${capacity ? capacityTableHtml(capacity, {lang, province, month}) : ''}`;
}

/**
 * The view of an open district or subdistrict. `v`: js/levels.js buildAreaView; `picture`: {size, capacity, mapParks}
 * of the area; `ctx`: the panel's context (meta, unit …); `unknown`: what a size or map filter leaves out; `register`:
 * {listed, counted} of the area whatever the status on view (the headline's two numbers).
 */
export function renderLevelArea(v, {lang = LANG, ctx = {}, picture = {}, classes = [], unknown = null, register = null, listLimit = 30} = {}) {
  if (!v) return '';
  const {area} = v, sub = area.level === 'S', province = provinceName(v.province, lang), word = levelWord(area.level, v.province, lang);
  const boundary = boundaryText(area, {district: v.above, provinceName: province, lang});
  const none = !v.listed ? `<div class="empty-note" role="note"><strong>${say(lang,
    v.lost ? `ยังไม่พบรายการที่ระบุ${word}นี้ได้` : `ไม่พบรายการใน${word}นี้${ctx.filtered ? 'ตามตัวกรองนี้' : ''}`,
    v.lost ? `No listing placed in this ${word} yet` : `No listing in this ${word}${ctx.filtered ? ' under these filters' : ''}`)}</strong>${
    v.lost ? `<span>${say(lang, `อีก ${count(v.lost, lang)} รายการของ${v.above ? areaName(v.above, lang) : province}ยังระบุ${word}ไม่ได้`, `${count(v.lost, lang)} more of ${v.above ? areaName(v.above, lang) : province} have no known ${word}`)}</span>` : ''}</div>` : '';
  const head = `<section class="detail-head"><button type="button" class="btn quiet back" data-action="back">${say(lang, 'กลับ', 'Back')}</button>
      ${subareaHead({area, district: v.above, provinceName: province, n: v.n, total: v.total, unit: unitWord(lang, v.n), lang, rank: v.of > 1 ? v.rank : 0, of: v.of})}
      ${v.listed ? `<div class="aha area-picture" aria-label="${say(lang, 'ข้อค้นพบ', 'Finding')}">${headlinePair({listed: register?.listed ?? v.listed, counted: register?.counted ?? v.counted})}${firstPicture(picture, lang)}</div>` : firstPicture({mapParks: picture.mapParks, mapParksShown: picture.mapParksShown, mapParksNarrowed: picture.mapParksNarrowed}, lang)}
      ${none}${unknownNote(unknown, lang)}
      ${v.listed ? `<div class="detail-actions"><button type="button" class="btn" data-action="open-table">${say(lang, 'ดูรายชื่อ', 'View the list')}</button></div>` : ''}
    </section>`;
  const inside = !sub && v.level ? `${levelListHtml(v.level, {lang})}${unplacedSection(v.level, {lang})}` : '';
  const rows = v.listed ? `<section class="panel-section"><div class="section-heading">${heading('park', say(lang, `รายการใน${word}นี้`, `Listings in this ${word}`))}<span class="hint">${count(v.listed, lang)} ${unitWord(lang, v.listed)}</span></div>${parkList(v.rows.slice(0, listLimit))}
      ${v.listed > listLimit ? `<p class="list-more"><button type="button" class="link-button" data-action="open-table">${say(lang, `ดูทั้งหมด ${count(v.listed, lang)} รายการ`, `See all ${count(v.listed, lang)} listings`)}</button></p>` : ''}</section>` : '';
  return `${head}${inside}${v.listed ? `${sizeSection(picture.size, classes, {lang})}${offerSection(picture.offer, {lang})}` : ''}${rows}
    ${provenance(ctx, boundary, {points: v.reference > 0, official: v.official > 0, unverified: v.unverified > 0,
      grounds: Boolean(picture.size?.outline || picture.mapParks != null), city: Boolean(picture.offer?.city), people: picture.capacity ? picture.capacity.month : ''})}`;
}
