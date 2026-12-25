/**
 * Area layers on the MapLibre map: the จังหวัด choropleth and HTML area labels.
 *
 * The 77 province outlines arrive in one file (data/provinces.geojson; js/app.js sets them with setFrames when they are
 * in). Every update only writes feature-state, so recolouring never re-tiles. Fill = the sample of the 41-sample rank
 * ramp of the records per province within scopeRows (LDS `count`), inserted beneath the basemap's first line layer so
 * roads and labels stay readable above an exact, opaque data colour; it switches off at zoom ≥ FILL_MAX_ZOOM (a hard
 * switch, never a fade), where a province fills the screen and the pins, the park areas of the basemap and the buildings
 * carry the reading.
 *
 * Every frame stays a click target at every zoom (`area-hit`, a transparent fill without maxzoom): from a selected
 * จังหวัด a click on the next one moves there. Hover draws a thin outline.
 *
 * EVID-05 per frame: measured (ramp sample) · no_data (no listing of the reading is declared there: the master is a
 * research register, not a census, so a province without a listing is not covered yet — the hatch, never a zero)
 * · measured_zero (the province has listings of the reading and its total adds none of them: parts, second listings —
 * sample 0 with the zero outline; only under a filter) · out_of_scope does not occur.
 */
import {summarizeAreas} from './areas.js';
import {buildCountRamp, classify} from './scales.js';
import {valueOf} from './model.js';

/** The zoom where the choropleth switches off — a hard switch, never a fade (data colours keep their opacity). */
export const FILL_MAX_ZOOM = 10.5;
export const fillSwitchZoom = () => FILL_MAX_ZOOM;
/**
 * maxzoom of every GeoJSON source the page adds. MapLibre 5.6.2 throws in SourceCache._updateRetainedTiles
 * (“reading 'key'”) when a pitched camera sits between maxzoom − 1 and maxzoom of a GeoJSON source and a near
 * tile of the level-of-detail cover reaches maxzoom before it has data (CityMETER · Shopping centers, seen
 * 2026-10-25 with the two-point camera at zoom 17.7 and the default maxzoom 18). Under the eye preset the near
 * tiles of the cover sit up to about half a level above the camera (calculateTileZoom), so every building camera
 * zoom (≤ js/shell/camera.js#BUILDING_MAX_ZOOM, 21) stays two levels below 24 — the most geojson-vt allows.
 */
export const GEOJSON_MAXZOOM = 24;
/** Lowest zoom at which the frames are drawn (the country fit never goes below 4). */
export const AREA_MIN_ZOOM = 3;
const SOURCE = 'areas', HATCH = 'nodata-hatch';
export const AREA_LAYERS = Object.freeze({hit: 'area-hit', fill: 'area-fill', hatch: 'area-nodata', zero: 'area-zero-outline', outline: 'area-outline', hover: 'area-hover', selected: 'area-selected'});

function cssVar(name, fallback) {
  const value = typeof getComputedStyle === 'function' && typeof document !== 'undefined' ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : '';
  return value || fallback;
}

/** First basemap line layer id, so data fills stay under roads and labels. */
export function firstLineLayerId(map) {
  const layers = map.getStyle()?.layers || [];
  return (layers.find(l => l.type === 'line') || layers.find(l => l.type === 'symbol'))?.id;
}

export function featureBounds(feature, LngLatBounds) {
  const b = new LngLatBounds();
  const walk = v => { if (typeof v[0] === 'number') b.extend(v); else v.forEach(walk); };
  walk(feature.geometry.coordinates);
  return b;
}

/** 135° hatch (EVID-05 no_data): data-no-data ground with border-emphasis strokes, 8 px tile. */
export function hatchImage(ground = '#D5DAD6', stroke = '#7D877F', size = 8) {
  const parse = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const [gr, gg, gb] = parse(ground), [sr, sg, sb] = parse(stroke);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const onLine = ((x + y) % size) < 1.5;
    const o = (y * size + x) * 4;
    data[o] = onLine ? sr : gr; data[o + 1] = onLine ? sg : gg; data[o + 2] = onLine ? sb : gb; data[o + 3] = 255;
  }
  return {width: size, height: size, data};
}

/**
 * Per-area model for the layer, the legend, the labels and the ranking colours. Every province of the index is listed;
 * one without a record of the reading is no_data (not covered yet), never a measured zero.
 */
export function buildAreaModel(rows, index, {unit = 'รายการ'} = {}) {
  const summaries = summarizeAreas(rows, index, {includeEmpty: true});
  // One 41-sample rank ramp over the provinces being read (js/scales.js#buildRamp); the legend, the labels and the charts read it.
  const ramp = buildCountRamp(summaries.map(s => valueOf(s)), {unit});
  const areas = summaries.map(s => {
    const value = valueOf(s);
    // A province whose listings are all listed beside the total (parts, second listings) has a total of 0: a measured
    // zero of the total, never “not in the register yet”.
    const c = value > 0 ? classify(value, ramp) : s.listed > 0 ? classify(0, ramp) : classify(null, ramp, 'no_data');
    return {id: s.id, name: s.name, nameEn: s.nameEn, province: s.id, value, count: s.count, listed: s.listed, counted: s.counted, review: s.review, points: s.points,
      state: c.state, fill: c.fill, ink: c.ink, outline: c.outline || null, label: s.label, bbox: s.bbox};
  });
  return {metric: 'count', unit, areas, byId: new Map(areas.map(a => [a.id, a])), ramp, zeroCount: areas.filter(a => a.state === 'measured_zero').length, noDataCount: areas.filter(a => a.state === 'no_data').length};
}

/**
 * The provinces that may carry a label on the map, in the model's order: the ones whose total under the current
 * filters (the search too) holds at least one listing, and the selected province whatever it holds — the reader's own
 * place stays named. Every other province at zero keeps its ground on the map (the zero outline, or the hatch of a
 * province the reading does not cover) and its row in the table and the panel, and gets no label.
 */
export const labelPool = (areas = [], {selected = ''} = {}) => areas.filter(a => a.value > 0 || (Boolean(selected) && a.id === selected));

/** The figure of a label chip: the province's total, or “—” for a province the reading does not cover (missing is never 0). */
export const labelFigure = (a, format = String) => (a.state === 'no_data' ? '—' : format(a.value));

const fs = (key, on, off = 0) => ['case', ['boolean', ['feature-state', key], false], on, off];
export function installAreaLayers(map, {areas}) {
  const beforeId = firstLineLayerId(map);
  const ground = cssVar('--data-no-data', '#D5DAD6'), emphasis = cssVar('--border-emphasis', '#7D877F');
  if (!map.hasImage(HATCH)) map.addImage(HATCH, hatchImage(ground, emphasis));
  map.addSource(SOURCE, {type: 'geojson', data: areas, maxzoom: GEOJSON_MAXZOOM, promoteId: 'id',
    attribution: 'ขอบเขตปกครอง: <a href="https://landometer.com/v3/citymeter" target="_blank" rel="noopener">CityMETER</a>'});
  // Click target only (never drawn): every frame at every zoom.
  map.addLayer({id: AREA_LAYERS.hit, type: 'fill', source: SOURCE, minzoom: AREA_MIN_ZOOM,
    paint: {'fill-color': '#000000', 'fill-opacity': 0}}, beforeId);
  map.addLayer({id: AREA_LAYERS.fill, type: 'fill', source: SOURCE, minzoom: AREA_MIN_ZOOM, maxzoom: FILL_MAX_ZOOM,
    paint: {'fill-color': ['coalesce', ['feature-state', 'fill'], '#000000'], 'fill-opacity': fs('filled', 1), 'fill-antialias': true}}, beforeId);
  map.addLayer({id: AREA_LAYERS.hatch, type: 'fill', source: SOURCE, minzoom: AREA_MIN_ZOOM, maxzoom: FILL_MAX_ZOOM,
    paint: {'fill-pattern': HATCH, 'fill-opacity': fs('nodata', 1)}}, beforeId);
  map.addLayer({id: AREA_LAYERS.zero, type: 'line', source: SOURCE, minzoom: AREA_MIN_ZOOM, maxzoom: FILL_MAX_ZOOM,
    paint: {'line-color': cssVar('--data-zero-outline', '#7D877F'), 'line-width': 2, 'line-opacity': fs('zero', 1)}}, beforeId);
  map.addLayer({id: AREA_LAYERS.outline, type: 'line', source: SOURCE, minzoom: AREA_MIN_ZOOM,
    paint: {'line-color': ['case', ['boolean', ['feature-state', 'quiet'], false], cssVar('--border-default', '#C9D0CB'), cssVar('--border-emphasis', '#7D877F')],
      'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.8, 9, 1.2, 12, 1.6],
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.8, 10.5, 1, 13, 0.5, 16, 0.35]}});
  map.addLayer({id: AREA_LAYERS.hover, type: 'line', source: SOURCE, minzoom: AREA_MIN_ZOOM,
    paint: {'line-color': cssVar('--map-selected-stroke', '#176B82'), 'line-width': 2, 'line-opacity': fs('hover', 0.7)}});
  map.addLayer({id: AREA_LAYERS.selected, type: 'line', source: SOURCE,
    paint: {'line-color': cssVar('--map-selected-stroke', '#176B82'), 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2, 9, 3],
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 12, fs('selected', 1), 15, fs('selected', 0.45)]}});

  let current = null, lastArgs = null;
  let ids = (areas.features || []).map(f => String(f.id ?? f.properties.id));

  /** The outlines arrived (or changed): re-set the source and re-apply the last state to every frame. */
  function setFrames(nextAreas) {
    map.getSource(SOURCE)?.setData(nextAreas);
    ids = (nextAreas.features || []).map(f => String(f.id ?? f.properties.id));
    if (lastArgs) update(lastArgs);
  }

  /**
   * model = buildAreaModel(scopeRows…); focus + quiet: with a selected province or a province focus only those frames
   * keep their fill; the rest stay outline-only.
   * outlineFocus: draw the selection stroke around the focused frames (the Aha's focus).
   * hollow: ids of frames that keep their outline and give up their fill (a province read by district).
   */
  function update(args = {}) {
    const {model, selectedId = '', focusIds = [], outlineFocus = true, visible = true, hollow = []} = args;
    if (!model) return current;
    lastArgs = args;
    current = model;
    const focus = new Set(selectedId ? [selectedId] : focusIds);
    const focusMode = focus.size > 0;
    const byId = model.byId;
    for (const id of ids) {
      const a = byId.get(id);
      const focused = !focusMode || focus.has(id);
      // `hollow`: a frame whose own areas are drawn above it (its districts carry the counts): its outline alone.
      const filled = Boolean(a) && focused && !hollow.includes(id);
      map.setFeatureState({source: SOURCE, id}, {
        fill: a?.fill || null, filled: filled && (a.state === 'measured' || a.state === 'measured_zero'),
        zero: filled && a.state === 'measured_zero', nodata: filled && a.state === 'no_data',
        quiet: focusMode && !focused, selected: id === selectedId || (!selectedId && outlineFocus && focusIds.includes(id)),
      });
    }
    for (const id of Object.values(AREA_LAYERS)) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
    return current;
  }

  function retheme() {
    const g = cssVar('--data-no-data', '#D5DAD6'), e = cssVar('--border-emphasis', '#7D877F');
    if (map.hasImage(HATCH)) map.updateImage(HATCH, hatchImage(g, e));
    if (map.getLayer(AREA_LAYERS.zero)) map.setPaintProperty(AREA_LAYERS.zero, 'line-color', cssVar('--data-zero-outline', '#7D877F'));
  }

  /** The frame under a screen point (any zoom ≥ AREA_MIN_ZOOM), as its id, or ''. */
  function hitTest(point) {
    if (!map.getLayer(AREA_LAYERS.hit) || map.getLayoutProperty?.(AREA_LAYERS.hit, 'visibility') === 'none') return '';
    const f = map.queryRenderedFeatures([point.x, point.y], {layers: [AREA_LAYERS.hit]})[0];
    return f ? String(f.id ?? f.properties?.id) : '';
  }
  let hovered = '';
  /** Thin outline on the frame under the pointer ('' clears). */
  function hover(id = '') {
    if (id === hovered) return;
    if (hovered) map.setFeatureState({source: SOURCE, id: hovered}, {hover: false});
    hovered = id;
    if (hovered) map.setFeatureState({source: SOURCE, id: hovered}, {hover: true});
  }

  function dispose() {
    for (const id of Object.values(AREA_LAYERS)) if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource(SOURCE)) map.removeSource(SOURCE);
    if (map.hasImage(HATCH)) map.removeImage(HATCH);
  }

  return {update, setFrames, retheme, dispose, hitTest, hover, model: () => current, layerIds: AREA_LAYERS};
}

/**
 * HTML labels (ink chips: name + value badge), collision-managed against each
 * other and the map chrome. Used for the province frames (a bounded set: the focus, the
 * selection and the frames with the most records in view).
 */
export function installAreaLabels(map, container, {onSelect, reservedBottom = () => 0, className = 'area-label', hostId = 'area-labels', hostLabel = 'พื้นที่บนแผนที่', minZoom = 0, maxZoom = Infinity, verb = 'กดเพื่อสำรวจ', detailZoomClass = true, maxLabels = 40, avoid = ''} = {}) {
  const host = document.createElement('div');
  host.id = hostId;
  host.className = 'area-labels';
  host.setAttribute('aria-label', hostLabel);
  container.append(host);
  let labels = [], frame = 0;
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  function layout() {
    const width = container.clientWidth, height = container.clientHeight - reservedBottom();
    const panel = container.closest('.map-panel'), rect = container.getBoundingClientRect();
    // `avoid`: chips of another label host this one must not cover.
    const chrome = [...panel.querySelectorAll(`.map-toolbar, .map-legend, .map-status, .map-aha, .maplibregl-ctrl-top-right${avoid ? `, ${avoid}` : ''}`)]
      .filter(e => e.offsetWidth && e.offsetHeight)
      .map(e => { const b = e.getBoundingClientRect(); return {left: b.left - rect.left - 4, right: b.right - rect.left + 4, top: b.top - rect.top - 4, bottom: b.bottom - rect.top + 4}; });
    const placed = [];
    const zoom = map.getZoom();
    if (detailZoomClass) panel.classList.toggle('is-detail-zoom', zoom >= FILL_MAX_ZOOM);
    const inWindow = zoom >= minZoom && zoom < maxZoom;
    let shown = 0;
    for (const e of labels) {
      const p = map.project(e.center);
      e.button.hidden = !(e.visible && inWindow && shown < maxLabels && p.x > 0 && p.x < width && p.y > 48 && p.y < height);
      if (e.button.hidden) continue;
      // A chip's size never changes after it is built: measure once (no forced layout on every frame of a move).
      if (!e.size) e.size = {w: e.button.offsetWidth, h: e.button.offsetHeight};
      const {w, h} = e.size;
      let position = null;
      for (const [dx, dy] of [[0, 0], [0, -26], [0, 26], [-36, 0], [36, 0]]) {
        const x = p.x + dx, y = p.y + dy;
        const box = {left: x - w / 2 - 4, right: x + w / 2 + 4, top: y - h / 2 - 3, bottom: y + h / 2 + 3};
        if (box.left < 4 || box.right > width - 4 || box.top < 48 || box.bottom > height || placed.some(b => overlaps(box, b)) || chrome.some(b => overlaps(box, b))) continue;
        position = {x, y, box};
        break;
      }
      e.button.hidden = !position;
      if (position) { e.button.style.left = `${position.x}px`; e.button.style.top = `${position.y}px`; placed.push(position.box); shown++; }
    }
  }
  const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(layout); };

  /** items: [{id, name, value, title, state, quiet, selected, swatch?, center:[lng,lat]}] in priority order. */
  function update(items, {visible = true} = {}) {
    host.replaceChildren();
    labels = [];
    for (const a of items) {
      if (!Array.isArray(a.center)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `area-label ${className} is-${a.state || 'measured'}${a.selected ? ' is-selected' : ''}${a.quiet ? ' is-quiet' : ''}`;
      button.innerHTML = '<span class="label-name"></span><span class="label-count data-number" aria-hidden="true"></span>';
      button.querySelector('.label-name').textContent = a.name;
      button.querySelector('.label-count').textContent = a.value;
      button.setAttribute('aria-label', `${a.title} ${verb}`);
      button.title = a.title;
      button.setAttribute('aria-pressed', String(Boolean(a.selected)));
      if (a.swatch) button.style.setProperty('--label-swatch', a.swatch);
      button.onclick = () => onSelect?.(a.id);
      host.append(button);
      labels.push({button, center: a.center, visible});
    }
    schedule();
  }
  map.on('move', schedule);
  map.on('resize', schedule);
  return {update, layout: schedule, dispose() { cancelAnimationFrame(frame); map.off('move', schedule); map.off('resize', schedule); host.remove(); }};
}
