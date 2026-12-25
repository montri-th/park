/**
 * Park · the shapes on the map (js/grounds.js says what they are):
 *   grounds   a listing's outline — a light fill and a line, in two samples of the LDS `count` scale the page already
 *             uses (the same HEX on both themes; solid, never an opacity on a data colour);
 *   circle    a dashed line: the size an official source states round a selected point, not the park's shape;
 *   map parks the parks on the map that the register does not list — a quiet line in a foundation tone, no fill.
 * A shape is drawn from the whole zoom where it is larger than a pin (the feature's own `z`, js/size.js shapeZoom) and
 * never below SHAPE_MIN_ZOOM, where the province colours are still on; the pin layer hides a pin from the same zoom
 * (js/pins.js), so a park is one mark at every zoom. The fill lies under the basemap's water, so a lake inside a park
 * stays a lake; the lines lie under the roads and the buildings.
 *
 * Press targets: a listing's grounds (`hitTest` → {kind: 'park', id}) and a park on the map that the register does not
 * list ({kind: 'map', osm, province}); a circle is never a target (its pin is).
 */
import {GEOJSON_MAXZOOM} from './map-layers.js';
import {SHAPE_MIN_ZOOM} from './size.js';

export const GROUND_LAYERS = Object.freeze({mapHit: 'map-park-hit', mapLine: 'map-park-line', fill: 'park-grounds-fill', line: 'park-grounds-line',
  circle: 'park-circle-line', selected: 'park-grounds-selected', circleSelected: 'park-circle-selected'});
const SOURCES = Object.freeze({grounds: 'park-grounds', circles: 'park-circles', map: 'map-parks'});
const EMPTY = Object.freeze({type: 'FeatureCollection', features: []});
/** The dash of a circle that is not a shape, and of nothing else on the map. */
export const CIRCLE_DASH = Object.freeze([2, 2]);

function cssVar(name, fallback) {
  const value = typeof getComputedStyle === 'function' && typeof document !== 'undefined' ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : '';
  return value || fallback;
}
/** The roles of the shapes: two samples of the `count` scale (data colours, the same on both themes) and two foundation tones. */
export const groundColors = () => ({
  fill: cssVar('--scale-count-2', '#BAD5D4'), line: cssVar('--scale-count-5', '#213E70'),
  selected: cssVar('--map-selected-stroke', '#176B82'), quiet: cssVar('--text-muted', '#7B877D'),
});

/** A shape shows from its own zoom on (filters are read at whole zooms). */
const shown = ['>=', ['zoom'], ['get', 'z']];
const only = id => ['all', shown, ['==', ['get', 'k'], id]];

export function installGroundsLayers(map, {fillBeforeId = undefined, lineBeforeId = undefined} = {}) {
  const c = groundColors(), under = id => (id && map.getLayer(id) ? id : undefined), L = GROUND_LAYERS;
  const attribution = 'ขอบเขตสวน: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>';
  map.addSource(SOURCES.map, {type: 'geojson', data: EMPTY, maxzoom: GEOJSON_MAXZOOM, attribution});
  map.addSource(SOURCES.grounds, {type: 'geojson', data: EMPTY, maxzoom: GEOJSON_MAXZOOM, attribution});
  map.addSource(SOURCES.circles, {type: 'geojson', data: EMPTY, maxzoom: GEOJSON_MAXZOOM});
  const low = under(fillBeforeId) || under(lineBeforeId), high = under(lineBeforeId);
  const width = ['interpolate', ['linear'], ['zoom'], 11, 1, 15, 1.6, 18, 2.2];
  // Press target only (never drawn), then the quiet line of a park the register does not list.
  map.addLayer({id: L.mapHit, type: 'fill', source: SOURCES.map, minzoom: SHAPE_MIN_ZOOM, filter: shown, paint: {'fill-color': '#000000', 'fill-opacity': 0}}, low);
  map.addLayer({id: L.fill, type: 'fill', source: SOURCES.grounds, minzoom: SHAPE_MIN_ZOOM, filter: shown, paint: {'fill-color': c.fill, 'fill-antialias': true}}, low);
  map.addLayer({id: L.mapLine, type: 'line', source: SOURCES.map, minzoom: SHAPE_MIN_ZOOM, filter: shown, paint: {'line-color': c.quiet, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.8, 16, 1.4]}}, high);
  map.addLayer({id: L.line, type: 'line', source: SOURCES.grounds, minzoom: SHAPE_MIN_ZOOM, filter: shown, layout: {'line-join': 'round'}, paint: {'line-color': c.line, 'line-width': width}}, high);
  map.addLayer({id: L.circle, type: 'line', source: SOURCES.circles, minzoom: SHAPE_MIN_ZOOM, filter: shown, paint: {'line-color': c.line, 'line-width': width, 'line-dasharray': [...CIRCLE_DASH]}}, high);
  map.addLayer({id: L.selected, type: 'line', source: SOURCES.grounds, minzoom: SHAPE_MIN_ZOOM, filter: only(''), layout: {'line-join': 'round'}, paint: {'line-color': c.selected, 'line-width': 3.5}}, high);
  map.addLayer({id: L.circleSelected, type: 'line', source: SOURCES.circles, minzoom: SHAPE_MIN_ZOOM, filter: only(''), paint: {'line-color': c.selected, 'line-width': 3, 'line-dasharray': [...CIRCLE_DASH]}}, high);

  let last = {grounds: null, circles: null, mapParks: null, showMapParks: true, selectedId: ''};
  /**
   * grounds, circles, mapParks: GeoJSON collections (js/grounds.js); a collection that is the same object as last time is
   * not sent again. selectedId: the open listing (its line in the selection tone). showMapParks: the reader's switch.
   */
  function update(next = {}) {
    const state = {...last, ...next};
    if (state.grounds !== last.grounds) map.getSource(SOURCES.grounds)?.setData(state.grounds || EMPTY);
    if (state.circles !== last.circles) map.getSource(SOURCES.circles)?.setData(state.circles || EMPTY);
    if (state.mapParks !== last.mapParks) map.getSource(SOURCES.map)?.setData(state.mapParks || EMPTY);
    if (state.selectedId !== last.selectedId) for (const id of [L.selected, L.circleSelected]) if (map.getLayer(id)) map.setFilter(id, only(state.selectedId || ''));
    for (const id of [L.mapHit, L.mapLine]) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', state.showMapParks ? 'visible' : 'none');
    last = state;
  }

  /** What stands under a screen point: a listing's grounds first, then a park the register does not list; null for neither. */
  function hitTest(point) {
    const layers = [L.fill, L.mapHit].filter(id => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');
    if (!layers.length) return null;
    const hits = map.queryRenderedFeatures([point.x, point.y], {layers});
    const park = hits.find(f => f.layer.id === L.fill);
    if (park) return {kind: 'park', id: park.properties.k};
    const other = hits.find(f => f.layer.id === L.mapHit);
    return other ? {kind: 'map', osm: other.properties.o, province: other.properties.p} : null;
  }

  /**
   * How many shapes of each kind are drawn at this zoom inside `view` ([west, south, east, north]; the whole map without
   * it): the legend names only what is on the map.
   */
  function drawn(view = null) {
    const zoom = map.getZoom();
    if (zoom < SHAPE_MIN_ZOOM) return {grounds: 0, circles: 0, mapParks: 0};
    const at = Math.floor(zoom), inside = f => !view || !f.bbox || !(f.bbox[2] < view[0] || f.bbox[0] > view[2] || f.bbox[3] < view[1] || f.bbox[1] > view[3]);
    const count = data => (data?.features || []).filter(f => f.properties.z <= at && inside(f)).length;
    return {grounds: count(last.grounds), circles: count(last.circles), mapParks: last.showMapParks ? count(last.mapParks) : 0};
  }

  function retheme() {
    const n = groundColors();
    if (map.getLayer(L.fill)) map.setPaintProperty(L.fill, 'fill-color', n.fill);
    for (const id of [L.line, L.circle]) if (map.getLayer(id)) map.setPaintProperty(id, 'line-color', n.line);
    for (const id of [L.selected, L.circleSelected]) if (map.getLayer(id)) map.setPaintProperty(id, 'line-color', n.selected);
    if (map.getLayer(L.mapLine)) map.setPaintProperty(L.mapLine, 'line-color', n.quiet);
  }
  function dispose() {
    for (const id of Object.values(L)) if (map.getLayer(id)) map.removeLayer(id);
    for (const id of Object.values(SOURCES)) if (map.getSource(id)) map.removeSource(id);
  }
  return {update, hitTest, drawn, retheme, dispose, layerIds: L};
}
