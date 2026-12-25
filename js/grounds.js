/**
 * Park · grounds: the outlines a park is drawn with, and the parks on the map that the register does not list.
 * No map here: the store reads the files, and pure functions turn them into what the layers draw (js/grounds-layers.js).
 *
 * The outlines are derived from OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) and kept in files of their own,
 * one per province (data/grounds/<CODE>.json, `citymeter-park-grounds/1`, each with that note): the rings of the
 * listings whose outline the register marks for use, and the parks on the map that the register does not list. A
 * province is read when the map comes close enough for a shape to show, or when one of its listings or areas is opened;
 * a file that does not arrive leaves the pins as they are and is asked for again the next time.
 *
 * What a listing is drawn with (a contract, DATA_METHOD.md §9):
 *   grounds  the outline the register matched to it and marks for use — its real shape on the map;
 *   circle   without such an outline, a dashed circle of the size an official source states, round a point the
 *            register selected. It has the park's size and nothing else of it: it is not the park's shape. Never round
 *            a position nobody verified;
 *   pin      everything else: its point alone, and its size is not known.
 * A shape stands for its park from the zoom where it is larger than a pin (js/size.js shapeZoom); below it the pin does.
 *
 * The parks on the map that the register does not list are not listings: nobody has checked that they are open to the
 * public. They are a layer of their own — a quiet outline, no fill — and never enter a count or a size of the register.
 */
import {hasPoint, verifiedPoint, pinRadius, squareAround} from './model.js';
import {circleRing, shapeZoom, SHAPE_MIN_ZOOM} from './size.js';
import {CAMERA} from './shell/camera.js';

export const GROUNDS_BASE = 'data/grounds/';
export const GROUNDS_SCHEMA = 'citymeter-park-grounds/1';

const boxOf = shape => {
  let w = 180, s = 90, e = -180, n = -90;
  for (const polygon of shape) for (const [x, y] of polygon[0]) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [w, s, e, n];
};
/** The pin a shape is measured against: the width of the park symbol at that zoom, in pixels. */
const pinPx = zoom => 2 * pinRadius(zoom);

/**
 * A province's file as the page keeps it, or an Error for a file of another shape.
 * {code, extract, credit, license, parks: Map(listing id → {id, osm, shape, box}), map: [{osm, name, nameEn, kind, sqm,
 * sub, hours, inside: [{id, th, en, n}], shape, box, zoom}]}. `kinds` and `things` are the words of data/parks.json.
 */
export function decodeGrounds(doc, code, {kinds = [], things = []} = {}) {
  if (doc?.schema !== GROUNDS_SCHEMA || doc.province !== code || !Array.isArray(doc.parks) || !doc.map || !Array.isArray(doc.map.osm)) throw new Error(`Invalid grounds file ${code}`);
  if (!doc.credit || !doc.license) throw new Error(`Grounds file ${code} without its licence note`);
  const parks = new Map(doc.parks.map(([id, osm, shape]) => [id, {id, osm, shape, box: boxOf(shape)}]));
  const m = doc.map;
  const map = m.osm.map((osm, i) => {
    const pairs = m.inside[i] || [], inside = [], shape = m.rings[i], box = boxOf(shape);
    for (let k = 0; k + 1 < pairs.length; k += 2) if (things[pairs[k]]) inside.push({...things[pairs[k]], n: pairs[k + 1]});
    return {osm, name: m.name[i] || '', nameEn: m.nameEn[i] || '', kind: kinds[m.kind[i]] || null, sqm: m.m2[i], sub: m.sub[i], hours: m.hours[i] || '', inside, shape, box,
      zoom: shapeZoom(m.m2[i], (box[1] + box[3]) / 2, pinPx)};
  });
  return {code, extract: doc.extract || '', credit: doc.credit, license: doc.license, parks, map, byOsm: new Map(map.map(x => [x.osm, x]))};
}

/**
 * The files, one province at a time.
 *   ensure(code)   read a province (once; a failure is asked for again on the next call) → its record, or null
 *   get(code), stateOf(code)   the record when it is there; '' | 'loading' | 'ready' | 'failed'
 *   of(row)        the grounds of a listing ({id, osm, shape, box}) once its province is read, else null
 */
export function createGroundsStore({fetchJSON, release = '', kinds = [], things = [], onLoad = null, onError = null} = {}) {
  const ready = new Map(), pending = new Map(), failed = new Set();
  function ensure(code) {
    if (!code) return Promise.resolve(null);
    if (ready.has(code)) return Promise.resolve(ready.get(code));
    if (pending.has(code)) return pending.get(code);
    failed.delete(code);
    const task = Promise.resolve().then(() => fetchJSON(`${GROUNDS_BASE}${code}.json${release ? `?v=${release}` : ''}`)).then(doc => {
      const province = decodeGrounds(doc, code, {kinds, things});
      ready.set(code, province);
      return province;
    }).catch(error => { failed.add(code); onError?.(code, error); return null; }).finally(() => pending.delete(code));
    pending.set(code, task);
    task.then(province => { if (province) onLoad?.(code, province); });
    return task;
  }
  return {
    ensure, get: code => ready.get(code) || null,
    stateOf: code => (ready.has(code) ? 'ready' : pending.has(code) ? 'loading' : failed.has(code) ? 'failed' : ''),
    of: row => (row?.grounds?.usable ? ready.get(row.province)?.parks.get(row.id) || null : null),
    codes: () => [...ready.keys()],
  };
}

/** What a listing is drawn with besides its pin: 'grounds' | 'circle' | '' (see the head of this file). */
export const shapeKind = row => (row?.grounds?.usable ? 'grounds' : Number.isFinite(row?.officialSqm) && verifiedPoint(row) && hasPoint(row) ? 'circle' : '');

/** The zoom from which a listing's shape is larger than its pin (Infinity: never, or no shape). */
export function shapeZoomOf(row) {
  const kind = shapeKind(row);
  if (!kind) return Infinity;
  const sqm = kind === 'grounds' ? row.grounds.sqm : row.officialSqm;
  return shapeZoom(sqm, Number.isFinite(row.latitude) ? row.latitude : 13.7, pinPx);
}

const feature = (geometry, properties, bbox) => ({type: 'Feature', geometry, properties, ...(bbox ? {bbox} : {})});
const multi = shape => ({type: 'MultiPolygon', coordinates: shape});

/**
 * The grounds of some listings as GeoJSON: one MultiPolygon per listing whose province is read ({k: id, s: series,
 * z: the zoom its shape shows from}). A listing whose file is not in yet has no feature: its pin stays.
 */
export function groundsCollection(rows, store) {
  const features = [];
  for (const row of rows) {
    const g = store.of(row);
    if (g) features.push(feature(multi(g.shape), {k: row.id, s: row.series, z: shapeZoomOf(row)}, g.box));
  }
  return {type: 'FeatureCollection', features};
}

/** The circles of some listings as GeoJSON lines ({k, z}): the stated size round the selected point, nothing more. */
export function circleCollection(rows) {
  const features = [];
  for (const row of rows) {
    if (shapeKind(row) !== 'circle') continue;
    const z = shapeZoomOf(row), ring = circleRing(row.longitude, row.latitude, row.officialSqm);
    const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
    features.push(feature({type: 'LineString', coordinates: ring}, {k: row.id, z: Number.isFinite(z) ? z : 99}, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]));
  }
  return {type: 'FeatureCollection', features};
}

/** The parks on the map that the register does not list, of the provinces read ({o: OpenStreetMap id, p: province, z}). */
export function mapParkCollection(store) {
  const features = [];
  for (const code of store.codes()) for (const x of store.get(code).map) features.push(feature(multi(x.shape), {o: x.osm, p: code, z: Number.isFinite(x.zoom) ? x.zoom : 99}, x.box));
  return {type: 'FeatureCollection', features};
}

/**
 * What the park camera frames for a listing: {anchor: [lon, lat], points: [[lon, lat], …], width (metres)} — its grounds
 * when they are read, else the circle of its stated size, else null (the caller frames a square round the point).
 * `least` metres each way are always in the frame, so a pocket park is seen with the street it stands on.
 */
export function shapeFrame(row, store, {least = 60, limit = 160} = {}) {
  const g = store?.of(row);
  let ring = null, anchor = null;
  if (g) {
    ring = g.shape.flatMap(polygon => polygon[0]);
    anchor = [(g.box[0] + g.box[2]) / 2, (g.box[1] + g.box[3]) / 2];
  } else if (shapeKind(row) === 'circle') {
    ring = circleRing(row.longitude, row.latitude, row.officialSqm, 32);
    anchor = [row.longitude, row.latitude];
  }
  if (!ring?.length) return null;
  // every `step`-th vertex: the frame needs the outline's reach, not every bend of it
  const step = Math.max(1, Math.ceil(ring.length / limit)), points = ring.filter((_, i) => i % step === 0);
  const ky = 110574, kx = 111320 * Math.cos((anchor[1] * Math.PI) / 180);
  let reach = 0;
  for (const [x, y] of ring) reach = Math.max(reach, Math.abs(x - anchor[0]) * kx, Math.abs(y - anchor[1]) * ky);
  if (reach < least) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) points.push([anchor[0] + (sx * least) / kx, anchor[1] + (sy * least) / ky]);
  return {anchor, points, width: 2 * Math.max(reach, least), kind: g ? 'grounds' : 'circle'};
}

/**
 * The ground of an opened listing as the camera must see it, [{ring, height, own}] with closed lon/lat rings on the ground: its
 * outline, whose buildings are the park's own surroundings and stay (`own`); without one the circle of its stated size, or a
 * spot of `spot` metres each way round its point. [] for a position nobody verified. js/massing.js hidersOf reads it.
 */
export function openGround(row, store, {spot = 30} = {}) {
  const g = store?.of(row);
  if (g) return g.shape.map(polygon => ({ring: polygon[0], height: 0, own: true}));
  if (!row || !hasPoint(row) || !verifiedPoint(row)) return [];
  return [{ring: shapeKind(row) === 'circle' ? circleRing(row.longitude, row.latitude, row.officialSqm, 32) : squareAround(row.longitude, row.latitude, spot), height: 0, own: false}];
}

/**
 * How a park opens (at the owner's request, for the demos of open grounds): seen from above with the shell's `model`
 * preset — pitch 60, bearing 28, field of view 14 — so the ground itself is seen and no tower stands in front of it;
 * never the eye-level view of a building. The frame is the park's outline, or the circle of its stated size, with a
 * margin (the shape fills OPEN_FILL of the free part of the map); a pocket park is seen a level closer. A park without
 * a known size is framed round its point, and no closer than NO_SIZE_MAX_ZOOM.
 * `target`: what js/app.js#focusTarget gives ({points, width} with a shape, {box} round a point alone).
 */
export const OPEN_PRESET = 'model';
export const OPEN_FILL = 0.86, POINT_FILL = 0.94;
export const PARK_MAX_ZOOM = 17, POCKET_MAX_ZOOM = 18, POCKET_WIDTH_M = 240, NO_SIZE_MAX_ZOOM = 16.5;
export function openCamera(target) {
  const shaped = Boolean(target?.points?.length);
  return {preset: OPEN_PRESET, bearing: CAMERA[OPEN_PRESET].bearing, fill: shaped ? OPEN_FILL : POINT_FILL,
    maxZoom: shaped ? (target.width < POCKET_WIDTH_M ? POCKET_MAX_ZOOM : PARK_MAX_ZOOM) : NO_SIZE_MAX_ZOOM};
}

/** The provinces whose box meets a view box ([west, south, east, north]), among `areas` ({id, bbox}). */
export function provincesInView(areas, [w, s, e, n]) {
  return areas.filter(a => Array.isArray(a.bbox) && !(a.bbox[2] < w || a.bbox[0] > e || a.bbox[3] < s || a.bbox[1] > n)).map(a => a.id);
}

/** The parks on the map of some subdistricts (6 digits) or districts (4 digits) of a read province: [{…}], for a count beside the register's. */
export function mapParksIn(province, code = '') {
  if (!province) return null;
  return code ? province.map.filter(x => String(x.sub).startsWith(code)) : province.map;
}
export {SHAPE_MIN_ZOOM};
