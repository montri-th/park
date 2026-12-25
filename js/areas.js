/**
 * Areas: จังหวัด (PROVINCE), the one level this product opens.
 *
 * The master declares a province for every record and no verified district (its own policy: the publisher's province
 * label only, no district code and no boundary inference), so the province is the analytical unit here. The index holds
 * the 77 provinces of the frames — production code, DOPA code, names, a label point and a bbox (data/parks.json
 * `provinces`) — without geometry, so ranks, search, breadcrumbs and camera fits work at once. The outlines arrive in
 * one file (data/provinces.geojson) and are attached to the same records (`feature`).
 *
 * Membership is the row's own: the province its source declares. Nothing is re-assigned here by the displayed point.
 *
 * The figure per province is a total of the listings of the reading (LDS `count`): each listing the master's count role
 * treats as a main-park candidate, once (row.total). A listing the master marks as a part of another park, a possible
 * part or project, a second listing of the same park or a place that is not a park is kept in the province's rows
 * (`listed`, `extra`) and never added to the total. A province without a listing of the reading is not covered yet —
 * `no_data`, never a measured zero. No ratio to the province's area or population is drawn.
 */

export function buildAreaIndex(provinces = []) {
  const byId = new Map();
  for (const p of provinces || []) {
    byId.set(p.id, {id: p.id, code: p.id, dopa: p.code, name: p.name, nameEn: p.nameEn || '', province: p.id,
      label: p.label || null, bbox: p.bbox || null, feature: null});
  }
  const areas = [...byId.values()];
  return {byId, provinceById: byId, areas, provinces: areas};
}

/** Attach the outlines (data/provinces.geojson) to the index records. Returns the area ids attached. */
export function attachFrames(index, geojson) {
  const ids = [];
  for (const f of geojson?.features || []) {
    const a = index.byId.get(String(f.id ?? f.properties?.id));
    if (a) { a.feature = f; ids.push(a.id); }
  }
  return ids;
}

/** The word in front of a province's name in running text (“จังหวัดเชียงใหม่”; Bangkok's own name needs none). */
export const areaWord = province => (province === 'BKK' ? '' : 'จังหวัด');
export const levelWords = () => ({area: 'จังหวัด'});
/** "กรุงเทพมหานคร" / "จังหวัดเชียงใหม่". */
export const areaLabel = a => (a ? `${areaWord(a.id)}${a.name}` : '');

/** Group rows by a key function into Map<key, rows[]>. */
export function groupBy(rows, key) {
  const m = new Map();
  for (const r of rows) { const k = key(r); let a = m.get(k); if (!a) m.set(k, a = []); a.push(r); }
  return m;
}

function stats(rows) {
  let points = 0, verified = 0, counted = 0, count = 0;
  for (const r of rows) {
    if (Number.isFinite(r.latitude)) { points++; if (r.point === 'reference' || r.point === 'official') verified++; }
    if (r.cohort === 'counted') counted++;
    if (r.total) count++;
  }
  return {count, listed: rows.length, extra: rows.length - count, points, verified, counted, review: rows.length - counted};
}

/**
 * Per-province summaries for `rows`: `count` is the area total (the listings the total adds), `listed` every listing of
 * the province in the selection. With includeEmpty, every province of `index` is listed, the ones without a row too.
 */
export function summarizeAreas(rows, index, {includeEmpty = false, grouped = null} = {}) {
  const by = grouped || groupBy(rows.filter(r => r.area), r => r.area);
  const list = [];
  for (const area of index.areas) {
    const members = by.get(area.id) || [];
    if (!includeEmpty && !members.length) continue;
    list.push({...area, rows: members, ...stats(members)});
  }
  return list;
}

const COLLATOR = new Intl.Collator('th');
/** Stable ordering by count (desc), then name. */
export const byCount = (a, b) => b.count - a.count || COLLATOR.compare(a.name, b.name) || String(a.id).localeCompare(String(b.id));
/** The ordering of the measure. */
export const byMetric = () => byCount;

/** Bounds-like [[w, s], [e, n]] of a record: its loaded outline, else its index bbox. */
export function recordBounds(record) {
  const g = record?.feature?.geometry;
  if (g) {
    let w = 180, s = 90, e = -180, n = -90;
    const walk = v => { if (typeof v[0] === 'number') { if (v[0] < w) w = v[0]; if (v[0] > e) e = v[0]; if (v[1] < s) s = v[1]; if (v[1] > n) n = v[1]; } else v.forEach(walk); };
    walk(g.coordinates);
    return [[w, s], [e, n]];
  }
  const b = record?.bbox;
  return Array.isArray(b) ? [[b[0], b[1]], [b[2], b[3]]] : null;
}

/**
 * Point → province id among the LOADED outlines, for DISPLAY only (where to anchor a label that is on screen).
 * Never membership: a row's province is always the one its source declares.
 */
export function areaLocator(index) {
  const inRing = ([x, y], ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const items = index.areas.filter(a => a.feature).map(a => {
    const g = a.feature.geometry;
    const polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
    let w = 180, s = 90, e = -180, n = -90;
    for (const p of polys) for (const [x, y] of p[0]) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
    return {id: a.id, polys, w, s, e, n};
  });
  return ([x, y]) => {
    for (const it of items) {
      if (x < it.w || x > it.e || y < it.s || y > it.n) continue;
      if (it.polys.some(p => inRing([x, y], p[0]) && !p.slice(1).some(h => inRing([x, y], h)))) return it.id;
    }
    return '';
  };
}
