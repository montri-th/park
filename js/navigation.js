/**
 * This demo's navigation on the shared header code: the titles of its controls and its pictogram subset. The
 * nav-7 glyphs and the help dialog are js/shell/navigation.js, the dataset picker js/shell/header.js
 * (citymeter-shell: edit those in every repository at once, js/shell/manifest.json).
 */
import {installNavigation, NAV_GLYPHS, NAV_ICON_CONTRACT} from './shell/navigation.js';
import {installHeader} from './shell/header.js';

export {NAV_GLYPHS, NAV_ICON_CONTRACT};

/**
 * Pictograms (a test exception to the LDS nav-7 rule; to be registered in LDS if it proves itself): the family's subset
 * as CityMETER · Administrative Area builds it from the Material Symbols Rounded source font — the same bytes, taken
 * whole (assets/icons/material-pictogram-300.json names every glyph, the source font and its hash). Same family and
 * axes as nav-7, a separate subset so the approved nav-7 bytes stay unchanged. The contract lists every glyph of the
 * file; this page uses:
 * park (park) = รายการ (listings) · province (location_city) = จังหวัด · area (map) = เขต/อำเภอ and the boundary of a
 * provenance line · segment (category) = ประเภทสวน · quality (verified) = ผ่านเกณฑ์นับ (the master's count rule; never
 * a rating) · people (diversity_3) = การเข้าใช้ตามที่แหล่งระบุ · child (child_care) = เด็กอายุ 0–14 ปีของพื้นที่ · maps
 * (location_on) = หมุด (a reference point or a position not verified) and the Google Maps action · ai, streetview = the outbound actions · rank, date,
 * construction, dataset = the provenance line and short copy · elevation (landscape) = the terrain legend item.
 * No star or medal glyph: it would read as a quality rating.
 */
export const PICTOGRAM_CONTRACT = Object.freeze({
  family: 'LDS Material Symbols Rounded Pictogram',
  file: 'assets/icons/material-pictogram-300.woff2', bytes: 11868,
  sha256: '314416790f0180f4591684a1b9073a820a4d1fd4d8b76986c10626fa65cf5f53',
  manifest: 'assets/icons/material-pictogram-300.json',
  axes: Object.freeze({FILL: 0, wght: 300, GRAD: 0, opsz: 24}),
  glyphs: Object.freeze({
    area: '\uE55B', province: '\uE7F1', segment: '\uE72C', ai: '\uE65F', streetview: '\uE56E', maps: '\uE0C8',
    building: '\uEA40', school: '\uE80C', students: '\uF233', teacher: '\uEAF0', classroom: '\uEB4F',
    level: '\uF1A9', fee: '\uEF63', quality: '\uEF76', programme: '\uEA19', history: '\uE8E5', aff: '\uE97A',
    closed: '\uE615', rail: '\uE570', compare: '\uE915', sea: '\uE176', elevation: '\uE564', relief: '\uEA16',
    forest: '\uEA99', rank: '\uF20C', date: '\uE878', distance: '\uE41C', construction: '\uEA3C', dataset: '\uF20E',
    learning: '\uE666', tutor: '\uE745', language: '\uE8E2', arts: '\uE40A', child: '\uEB41', hotel: '\uEFDF',
    estate: '\uEBB8', office: '\uF1D0', venue: '\uE54C', camera: '\uE412', factory: '\uEBBC', fitness: '\uEB43',
    grocery: '\uE8CC', brand: '\uEAD5', pharmacy: '\uE550', restaurant: '\uE56C', gov: '\uE84F', hospital: '\uE548',
    university: '\uEA3E', home: '\uE9B2', luggage: '\uF235', trade: '\uEF63', park: '\uEA63', bank: '\uE2EB',
    optical: '\uF6EE', salon: '\uE14E', nail: '\uE764', pet: '\uE91D', car: '\uEA56', services: '\uE326',
    furniture: '\uEFED', gold: '\uE8E0', apparel: '\uEF7B', beauty: '\uEF9D', sport: '\uEA26', hobby: '\uE7C8',
    clinic: '\uE0A7', massage: '\uEB4C', playground: '\uEA52', museum: '\uEA36', cinema: '\uE404', temple: '\uEAB3',
    housing: '\uE58A', tour: '\uEF75', market: '\uEA12', fuel: '\uE546', railway: '\uEFF8', busstation: '\uE576',
    flight: '\uE539', boat: '\uEFF5', bus: '\uEFF6', moto: '\uE9F9', up: '\uE8E5', down: '\uE8E3', flat: '\uE8E4',
    vehicle: '\uEFF7', people: '\uF8D9', wallet: '\uE850', road: '\uEF3B', economy: '\uF190', family: '\uF1A2',
    work: '\uE943', shopping: '\uF1CC',
  }),
  /** The glyphs this page draws (js/panel.js, js/app.js, js/ask.js, js/labels.js, index.html, styles.css). */
  used: Object.freeze(['park', 'province', 'area', 'segment', 'quality', 'people', 'child', 'maps', 'ai', 'streetview', 'rank', 'date',
    'construction', 'dataset', 'elevation']),
  status: 'test exception to LDS nav-7: the family subset of CityMETER · Administrative Area, the same bytes; not an LDS-registered asset',
  fallback: 'Text labels carry the meaning; pictograms stay hidden until the font has loaded.',
});
const TITLES = {
  'fit-map': 'ปรับแผนที่ให้เห็นพื้นที่ที่โฟกัสหรือพื้นที่ที่เลือก',
  'country-map': 'ดูทั้งประเทศรายจังหวัด',
  'toggle-3d': 'สลับ 3 มิติ / 2 มิติ',
  'toggle-neighborhoods': 'แสดงหรือซ่อนสีและขอบเขตจังหวัด',
  'close-mobile-panel': 'กลับไปแผนที่',
  'sheet-back': 'กลับไปหน้าก่อน',
  'mobile-panel': 'เปิดแผงข้อมูลและตัวกรอง',
  'open-help': 'เปิดวิธีใช้',
  'open-help-sheet': 'เปิดวิธีใช้',
  'toggle-insights': 'เปิดหรือย่อกราฟเปรียบเทียบพื้นที่',
  'open-table': 'เปิดตารางรายชื่อตามตัวกรอง',
  'toggle-table': 'ปิดตารางและกลับไปแผนที่',
  'search': 'ค้นหาชื่อสวน รหัส ประเภท หน่วยงาน เขต/อำเภอ หรือจังหวัด',
  'cohort': 'กรองตามสถานะ: ทุกรายการ ผ่านเกณฑ์นับ หรือยังไม่ผ่านเกณฑ์นับ',
  'reason': 'กรองตามเหตุผลที่ยังไม่ผ่านเกณฑ์นับ',
  'group': 'กรองตามประเภทสวน',
  'province': 'กรองตามจังหวัด',
  'prev-page': 'ดูหน้าก่อนหน้าของตาราง',
  'next-page': 'ดูหน้าถัดไปของตาราง',
  'tab-areas': 'เปรียบเทียบจำนวนของแต่ละจังหวัด',
  'tab-mix': 'ดูประเภทสวนในแต่ละจังหวัด',
};

if (typeof document !== 'undefined') {
  installNavigation({titles: TITLES, pictogramProbe: PICTOGRAM_CONTRACT.glyphs.park});
  installHeader();
}
