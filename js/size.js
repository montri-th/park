/**
 * Park · sizes: what a listing's size is, how it is said, the page's own size classes, the sums of a view and the circle
 * of a stated size. Pure: no DOM, no map.
 *
 * A listing's size (a contract, DATA_METHOD.md §8):
 *   official  the size an official source states, where the register holds it with a confirmed unit (row.officialSqm);
 *   outline   else the size of the OpenStreetMap outline the register matched to the listing and marks for use
 *             (row.grounds.sqm);
 *   unknown   every other listing: its size is not known, which is never a zero and never drawn.
 * A sum adds a listing once (row.total, as every area total does) and only where its size is known, so a sum is a lower
 * bound and is always said with the number of listings it adds and the number it could not add.
 *
 * Units: ไร่-งาน-ตร.ว. for Thai readers (1 ไร่ = 4 งาน = 400 ตร.ว. = 1,600 ตร.ม.), square metres and hectares in English.
 * An official size is printed to the ตารางวา its source gives; a size measured from an outline is rounded, since an
 * outline drawn by map contributors carries no such precision.
 *
 * Size classes are this page's own (scripts/dataset.json `size.classes`): a way to read the spread, not an agency's
 * classification.
 */
export const SQM_PER_RAI = 1600, SQM_PER_NGAN = 400, SQM_PER_WA = 4;

const TH = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
const EN = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});
const fixed = (v, digits, lang) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'th-TH', {minimumFractionDigits: 0, maximumFractionDigits: digits}).format(v);
const whole = (v, lang) => (lang === 'en' ? EN : TH).format(v);

/** The size of a listing in square metres, or null when it is not known. */
export const knownSqm = r => (Number.isFinite(r?.officialSqm) ? r.officialSqm : r?.grounds?.usable && Number.isFinite(r.grounds.sqm) ? r.grounds.sqm : null);
/** Where that size comes from: 'official' | 'outline' | ''. */
export const sizeSource = r => (Number.isFinite(r?.officialSqm) ? 'official' : r?.grounds?.usable && Number.isFinite(r.grounds.sqm) ? 'outline' : '');

/** ไร่, งาน and ตร.ว. of a size ({rai, ngan, wa}; wa keeps two decimals). */
export function raiParts(sqm) {
  const wa = Math.round((sqm / SQM_PER_WA) * 100) / 100;
  const rai = Math.floor(wa / 400), ngan = Math.floor((wa - rai * 400) / 100);
  return {rai, ngan, wa: Math.round((wa - rai * 400 - ngan * 100) * 100) / 100};
}

/**
 * A size in words. `exact` (an official figure): every part its source gives — “121 ไร่ 3 งาน 38 ตร.ว.”, “5 ตร.ว.”;
 * otherwise rounded to what a measured outline or a sum can carry — whole ไร่ from 10 ไร่, ไร่ and งาน from 1 ไร่, งาน and
 * whole ตร.ว. below. English: square metres under a hectare, hectares above (“5,085 sq m”, “57.6 ha”).
 */
export function sizeText(sqm, {lang = 'th', exact = false} = {}) {
  if (!Number.isFinite(sqm) || sqm <= 0) return '';
  if (lang === 'en') {
    if (sqm < 10000) return `${exact ? fixed(sqm, 2, 'en') : whole(Math.max(1, Math.round(sqm)), 'en')} sq m`;
    const ha = sqm / 10000;
    return `${fixed(ha, ha < 10 ? 2 : ha < 100 ? 1 : 0, 'en')} ha`;
  }
  const join = parts => parts.filter(([n]) => n > 0).map(([n, unit, digits = 0]) => `${fixed(n, digits)} ${unit}`).join(' ');
  if (exact) {
    const p = raiParts(sqm);
    return join([[p.rai, 'ไร่'], [p.ngan, 'งาน'], [p.wa, 'ตร.ว.', 2]]) || `${fixed(sqm / SQM_PER_WA, 2)} ตร.ว.`;
  }
  const rai = sqm / SQM_PER_RAI;
  if (rai >= 10) return `${whole(Math.round(rai))} ไร่`;
  if (rai >= 1) {
    const ngan = Math.round(sqm / SQM_PER_NGAN);
    return join([[Math.floor(ngan / 4), 'ไร่'], [ngan % 4, 'งาน']]);
  }
  const wa = Math.max(1, Math.round(sqm / SQM_PER_WA));
  return join([[Math.floor(wa / 100), 'งาน'], [wa % 100, 'ตร.ว.']]);
}

/** The range of a class in words: “ไม่ถึง 2 ไร่”, “2–25 ไร่”, “เกิน 125 ไร่”; in English in hectares. */
export function classRange(cls, classes = [], lang = 'th') {
  const i = classes.findIndex(c => c.id === cls.id), below = i > 0 ? classes[i - 1] : null;
  const from = below ? below.underRai ?? below.upToRai : 0, to = cls.underRai ?? cls.upToRai ?? null;
  const ha = rai => fixed((rai * SQM_PER_RAI) / 10000, 2, 'en');
  if (lang === 'en') return !from ? `under ${ha(to)} ha` : to == null ? `over ${ha(from)} ha` : `${ha(from)}–${ha(to)} ha`;
  return !from ? `ไม่ถึง ${whole(to)} ไร่` : to == null ? `เกิน ${whole(from)} ไร่` : `${whole(from)}–${whole(to)} ไร่`;
}

/**
 * The class of a size among `classes` (in order; `underRai`: below that many ไร่, `upToRai`: up to and with it, neither:
 * everything larger), or null for a size that is not known.
 */
export function classOf(sqm, classes = []) {
  if (!Number.isFinite(sqm) || sqm <= 0) return null;
  const rai = sqm / SQM_PER_RAI;
  return classes.find(c => (c.underRai != null ? rai < c.underRai : c.upToRai != null ? rai <= c.upToRai : true)) || null;
}
/** The id of a listing's size class; 'unknown' when its size is not known. */
export const sizeClassId = (r, classes) => classOf(knownSqm(r), classes)?.id || UNKNOWN;
export const UNKNOWN = 'unknown';

/**
 * What a view says of size: the listings an area total adds (`total`), how many of them have a known size (`known`),
 * what those add up to (`sqm`, a lower bound), the spread by class and the largest ones. Listings an area total does not
 * add (a part of another park, a second listing) are left out, as in every total: a part's ground is its parent's.
 */
export function sizeSummary(rows, classes = [], {largest = 5} = {}) {
  const byClass = classes.map((c, index) => ({...c, index, count: 0, sqm: 0}));
  let total = 0, known = 0, sqm = 0, official = 0;
  const sized = [];
  for (const r of rows) {
    if (!r.total) continue;
    total++;
    const size = knownSqm(r);
    if (size == null) continue;
    known++; sqm += size;
    if (sizeSource(r) === 'official') official++;
    const c = classOf(size, classes);
    if (c) { const slot = byClass.find(x => x.id === c.id); slot.count++; slot.sqm += size; }
    sized.push(r);
  }
  sized.sort((a, b) => knownSqm(b) - knownSqm(a) || String(a.id).localeCompare(String(b.id)));
  return {total, known, unknown: total - known, sqm, official, outline: known - official, byClass, largest: sized.slice(0, largest)};
}

/** Square metres of known park ground per registered person: null without people. Never rounded up to look larger. */
export const perPerson = (sqm, people) => (Number.isFinite(sqm) && sqm > 0 && Number.isFinite(people) && people > 0 ? sqm / people : null);
/** “1.7”, “0.03”, “ไม่ถึง 0.01”: square metres per person with the digits that still say something. */
export function perPersonText(value, lang = 'th') {
  if (!(value > 0)) return '';
  if (value < 0.01) return lang === 'en' ? 'under 0.01' : 'ไม่ถึง 0.01';
  return fixed(value, value < 1 ? 2 : 1, lang);
}

/* ---------- a circle of a stated size ---------- */

/** The radius in metres of a circle of `sqm` square metres. */
export const circleRadius = sqm => Math.sqrt(sqm / Math.PI);
/**
 * A closed lon/lat ring: the circle of `sqm` square metres round a point. It has the stated size and nothing else of the
 * park: not its shape, not its edge. `steps` sides; the polygon is given the circle's own area (its vertices stand a
 * little outside the circle), so the drawn figure measures what the source states.
 */
export function circleRing(lon, lat, sqm, steps = 64) {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || !(sqm > 0)) return [];
  // a regular polygon of n sides and circumradius R covers n/2 · R² · sin(2π/n)
  const radius = Math.sqrt((2 * sqm) / (steps * Math.sin((2 * Math.PI) / steps)));
  const dy = radius / 110574, dx = radius / (111320 * Math.cos((lat * Math.PI) / 180));
  const ring = [];
  for (let i = 0; i < steps; i++) { const a = (2 * Math.PI * i) / steps; ring.push([lon + dx * Math.cos(a), lat + dy * Math.sin(a)]); }
  ring.push(ring[0]);
  return ring;
}
/** Ground area of a lon/lat ring in square metres (a local flat projection: the scale of the ring's own latitude). */
export function ringSqm(ring) {
  if (!Array.isArray(ring) || ring.length < 4) return 0;
  const lat0 = ring.reduce((s, p) => s + p[1], 0) / ring.length, kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110574;
  let sum = 0;
  for (let i = 0; i + 1 < ring.length; i++) sum += ring[i][0] * kx * ring[i + 1][1] * ky - ring[i + 1][0] * kx * ring[i][1] * ky;
  return Math.abs(sum) / 2;
}

/* ---------- when a shape is larger than a pin ---------- */

/** Metres per pixel of the map at a zoom and a latitude (512 px tiles, as MapLibre draws). */
export const metresPerPixel = (zoom, lat) => (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
/** Shapes are drawn from this zoom at the earliest: above the zoom where the province colours switch off. */
export const SHAPE_MIN_ZOOM = 11;
export const SHAPE_MAX_ZOOM = 19;
/**
 * The whole zoom from which a ground of `sqm` square metres is larger on screen than a pin of `pinPx(zoom)` pixels
 * across (the width of a circle of the same size is compared): from there the shape stands for the park. Infinity for a
 * ground that stays smaller than a pin at every zoom the map draws.
 */
export function shapeZoom(sqm, lat, pinPx = () => 13) {
  if (!(sqm > 0)) return Infinity;
  const width = 2 * circleRadius(sqm);
  for (let z = SHAPE_MIN_ZOOM; z <= SHAPE_MAX_ZOOM; z++) if (width / metresPerPixel(z, lat) > pinPx(z)) return z;
  return Infinity;
}

/* ---------- opening hours as the map writes them ---------- */

const DAYS = {Mo: ['จันทร์', 'Mon'], Tu: ['อังคาร', 'Tue'], We: ['พุธ', 'Wed'], Th: ['พฤหัสบดี', 'Thu'], Fr: ['ศุกร์', 'Fri'], Sa: ['เสาร์', 'Sat'], Su: ['อาทิตย์', 'Sun']};
const TIME = '(\\d{1,2}):(\\d{2})';
const SPAN = new RegExp(`^${TIME}-${TIME}$`);
const clock = (h, m) => `${String(h).padStart(2, '0')}:${m}`;
/**
 * Opening hours in words, for the few ways the map writes them that have one reading: “24/7”, “sunrise-sunset”, a time
 * span every day, or a run of days with time spans. {text, plain}: `plain` false means the value is shown as the map
 * writes it (anything else: a note, a mix of rules, a spelling of its own).
 */
export function hoursText(raw, lang = 'th') {
  const value = String(raw ?? '').trim(), en = lang === 'en';
  if (!value) return {text: '', plain: true};
  if (value === '24/7') return {text: en ? 'Open 24 hours' : 'เปิดตลอด 24 ชั่วโมง', plain: true};
  if (value === 'sunrise-sunset') return {text: en ? 'Sunrise to sunset' : 'พระอาทิตย์ขึ้นถึงพระอาทิตย์ตก', plain: true};
  const m = /^(?:(Mo|Tu|We|Th|Fr|Sa|Su)-(Mo|Tu|We|Th|Fr|Sa|Su)\s+)?(\S+)$/.exec(value);
  if (m) {
    const spans = m[3].split(',').map(s => SPAN.exec(s));
    if (spans.every(Boolean) && spans.every(s => +s[1] <= 24 && +s[3] <= 24 && +s[2] < 60 && +s[4] < 60)) {
      const times = spans.map(s => `${clock(s[1], s[2])}–${clock(s[3], s[4])}`).join(en ? ', ' : ' และ ');
      const days = !m[1] || (m[1] === 'Mo' && m[2] === 'Su') ? (en ? 'Daily' : 'ทุกวัน') : `${DAYS[m[1]][en ? 1 : 0]}–${DAYS[m[2]][en ? 1 : 0]}`;
      return {text: `${days} ${times}`, plain: true};
    }
  }
  return {text: value, plain: false};
}
