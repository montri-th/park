/**
 * CityMETER · Park — application orchestration (the code of CityMETER · Hospital 0.7.1, the nearest sibling of the demo
 * family, with what belongs to this dataset: one measure, the province as the one area level, a status on every listing).
 *
 * One committed selection drives everything. Three row scopes, named the same way everywhere:
 *   scopeRows — rows after the search/cohort/group filters, BEFORE any province selection or province focus: the
 *               comparison base for the Aha, the choropleth, the charts and every rank.
 *   baseRows  — scopeRows narrowed by the selected จังหวัด (if any).
 *   rows      — baseRows narrowed by the province focus (if any): pins with detail, the table.
 *
 * Measure (DATA_METHOD.md §2): listings in the research register (“รายการ”, LDS `count`). At the owner's request the
 * default view shows every listing, the ones the register has not finished checking too; each carries its status (it
 * passes the register's count rule, or it waits for a check, with the reason) and the reader can filter by it. The
 * headline always gives the register's two numbers side by side (registerOf): listings · listings that pass the rule.
 * An area total, the map colouring and the first finding add a listing once and never a part of another park, a
 * possible part or project, a second listing or a place that is not a park (js/model.js `row.total`): those stay in
 * the lists, the table and on the map with their label.
 *
 * Province focus has three modes (state.focusAreaIds / state.autoFocus):
 *   none     — default: the whole country, every province filled and every point a symbol, nothing quiet — the page
 *              opens on every listing (the family opens on the leading province; here that province holds a small
 *              share of the listings, and the default view shows them all). ?focus=all reads the same.
 *   auto     — ?focus=top (the button “โฟกัส”): the province with the most listings of the reading (js/area-insight.js).
 *   explicit — ?focus=a,b chosen by the user.
 *
 * National scale: the area index (data/parks.json `provinces`) has every province without geometry, so ranks, panels,
 * charts and camera fits work at once; the outlines arrive in one optional file (data/provinces.geojson).
 *
 * Focus + quiet on the map: data fills and cue pins only for the focused part; everything else stays visible but quiet
 * (outline-only provinces, grey dots, pale city massing). From FILL_MAX_ZOOM the fill switches off: the pins, the park
 * areas of the basemap and the buildings carry the reading.
 *
 * Points, two kinds, never mixed: the reference point the register selected inside the park's own area (a filled
 * symbol) and the coordinate the listing's source gives, which the register has not verified (the same symbol, open:
 * “ตำแหน่งยังไม่ยืนยัน”). A listing with a point is looked at in 3D: a square round the point is framed in two-point
 * perspective — wider round a position that is not verified — with the buildings round it drawn in detail. A point is
 * never an entrance; no building is joined to a park, highlighted or named as the park's.
 *
 * Map clicks, in order: focus pin → จังหวัด (`area-hit`, every zoom). Quiet context dots are never targets.
 * Panel modes: overview | area (a province) | park (with a back stack).
 * URL state (own names, inside): filters, province, areas, view, park, view3d — written in the shared grammar
 * d · at · e · f.* · focus · view · v3d by citymeter-shell (js/shell/url.js), with a browser history entry per level
 * (the back button goes up a level).
 */
import {registerDataNames} from './lang.js';
import {provinces as provinceList, provinceByCode, provinceCodeFrom, setProvinces, decodeDataset, filterRows, summarize, hasPoint, verifiedPoint, pointWord, frameBoxOf, unitWords, pinRadius, squareAround, COHORTS, DEFAULT_COHORT, POINT_WORDS, PARK_REACH_M} from './model.js';
import {buildAreaIndex, attachFrames, areaLabel, areaLocator, recordBounds} from './areas.js';
import {summarizeAreaInsight, filterAreaRows} from './area-insight.js';
import {renderInsightChart} from './charts.js';
import {loadMapLibrary} from './shell/vendors.js';
import {installBranchPins, DETAIL_MIN_ZOOM} from './pins.js';
import {installAreaLayers, installAreaLabels, buildAreaModel, labelPool, labelFigure, AREA_MIN_ZOOM, FILL_MAX_ZOOM} from './map-layers.js';
import {buildOverview, buildAreaProfile, buildParkDetail, orderRows} from './profile-model.js';
import {renderOverview, renderArea, renderPark, renderFilterChips, subLine, districtText, statusParts, esc, num} from './panel.js';
import {buildMapStyle, basemapPalette, TILEJSON_URL, MASSING_BEFORE} from './shell/map-style.js';
import {installMassing, FOCUS_MIN_ZOOM} from './massing.js';
import {presetFor, applyPreset, fitPitched, fitBuilding, groundAt} from './shell/camera.js';
import {guardRetainedTiles, guardElevationFreeze, mapBudget, budgetPixelRatio, watchContext} from './shell/maplibre-guard.js';
import {buildBreadcrumb, renderBreadcrumb, breadcrumbText, DATASET} from './breadcrumb.js';
import {rampLegendHTML} from './scales.js';
import {cueMarkup} from './cues.js';
import {installParkLabels} from './labels.js';
import {installTerrain} from './shell/terrain.js';
import {createCodec, createNavigator, parseTime} from './shell/url.js';
import {LANG} from './shell/i18n.js';
import {MEASURES, contextDocs, contextFile, trendAt, trendBlocks, trendSource, validTrend} from './trend-view.js';
import {pageTitle} from './shell/title.js';

const $ = id => document.getElementById(id);
const FIELDS = ['search', 'cohort', 'group', 'reason', 'province'];
/** Filters that narrow the reading of a province (the province itself is the selection, not a narrowing). */
const NARROWING = ['search', 'group', 'reason'];
const BANGKOK = {center: [100.56, 13.735], zoom: 9.5};
/** Release tag of this module (index.html import map). */
const RELEASE = (() => { try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch { return ''; } })();
const THEME_KEY = 'citymeter-park-theme';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobilePortrait = () => matchMedia('(max-width: 760px) and (orientation: portrait)').matches;

const state = {
  data: null, index: null, provincesGeo: null,
  scopeRows: [], baseRows: [], rows: [], otherRows: [], registerRows: [], insight: null,
  view: 'areas', page: 0,
  focusAreaIds: [], autoFocus: false, focusIds: [], selectedArea: '', selectedId: '',
  panel: {mode: 'overview', id: ''}, history: [],
  map: null, loaded: false, mapTheme: '', popup: null, initialCameraDone: false, tileTemplate: '',
  view3d: true, showAreas: true,
  pins: null, massing: null, areaLayers: null, labels: null, areaModel: null, parkLabels: null, rowById: new Map(),
  scopeKey: '', labelView: new Map(), locateArea: null, lastPreset: '',
  // Park camera: what was framed last ({id, refits}) and whether the user moved the map since.
  framed: null, userCamera: false,
  // Children aged 0–14 in the area: Administrative Area's population files, loaded per province the first time a view
  // shows them; the range chip the reader chose; `t`, the period the address names (Christian era).
  trend: {docs: new Map(), loading: new Set(), failed: new Set()}, trendChip: '', t: '',
};

/* ---------- address (citymeter-shell, js/shell/url.js) ---------- */
// The page keeps its own parameter names inside (saveURL / restoreFromURL); the shell writes them in the shared
// grammar d · at · e · f.* · focus · view · v3d, and opening a province or a park adds one browser history entry, so
// the back button goes up a level. `d=park` is this repository's proposal, not a production dataset yet (the registry
// row research.TH.park has no product dataset id); the `e` kind (`park`: the master's record id) is provisional until
// the dataset registry declares it.
const nav = createNavigator(createCodec({
  dataset: DATASET, levels: ['P'], place: {province: 'province'},
  items: {park: 'park'}, filters: FIELDS,
}), {onPop: restoreFromHistory});

/* ---------- helpers ---------- */
const values = () => Object.fromEntries(FIELDS.map(k => [k, $(k).value]));
const cohort = () => (COHORTS[$('cohort').value] ? $('cohort').value : DEFAULT_COHORT);
const unit = () => unitWords(cohort());
const rowById = id => state.rowById.get(id) || null;
const areaById = id => state.index.byId.get(id) || null;
// Null-safe: an embedding page or extension may detach the tray while map callbacks are still queued.
const bottomSpace = () => ($('insights')?.getBoundingClientRect().height ?? 0) + 12;
/** Area labels also keep clear of the map attribution (its live height is --attrib-height on .map-panel). */
const labelBottomSpace = () => { const panel = document.querySelector('.map-panel'); return bottomSpace() + (panel ? parseFloat(getComputedStyle(panel).getPropertyValue('--attrib-height')) || 0 : 0); };
const activeFilterCount = f => FIELDS.filter(k => f[k] && !(k === 'cohort' && f[k] === DEFAULT_COHORT)).length;
const overviewPanel = () => ({mode: 'overview', id: ''});
const announce = text => { $('announcement').textContent = text; };
const theme = () => document.documentElement.dataset.theme;
const focusMode = () => (state.focusAreaIds.length ? 'explicit' : state.focusIds.length ? 'auto' : 'none');
const sheetOpen = () => mobilePortrait() && $('panel').classList.contains('is-open');
const animate = () => !reduced();
const cssVar = (name, fallback = '') => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
/** A park with a reference point is looked at in two-point perspective (eye), framed to the free part of the map. */
const twoPoint = () => state.panel.mode === 'park' && hasPoint(rowById(state.panel.id));
const cameraPreset = () => presetFor({view3d: state.view3d, mode: state.panel.mode === 'overview' ? 'overview' : 'detail', twoPoint: twoPoint()});

function saveURL() {
  const f = values(), p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v && !(k === 'cohort' && v === DEFAULT_COHORT)) p.set(k, v);
  if (state.t) p.set('t', state.t);
  if (state.focusAreaIds.length) p.set('areas', state.focusAreaIds.join(','));
  else if (state.autoFocus) p.set('areas', 'top');
  if (state.view !== 'areas') p.set('view', state.view);
  if (state.panel.mode === 'park' && state.panel.id) p.set('park', state.panel.id);
  if (!state.view3d) p.set('view3d', '0');
  nav.commit(p);
}

/* ---------- theme ---------- */
function applyTheme() {
  const value = $('theme').value;
  const next = value === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value;
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, value); } catch {}
  if (state.map && next !== state.mapTheme) {
    state.loaded = false;
    disposeSpatial();
    state.mapTheme = next;
    state.map.setStyle(buildMapStyle(next), {diff: false});
  }
  if (state.data) drawChart();
}

function disposeSpatial() {
  for (const k of ['parkLabels', 'terrain', 'massing', 'pins']) { try { state[k]?.dispose(); } catch (e) { console.warn('dispose', k, e); } state[k] = null; }
  state.areaLayers = null;
}

/* ---------- selection ---------- */
function update({fit = false} = {}) {
  const f = values();
  // The scope only changes with the filters: a selection reuses it (and the pins keep their context).
  const scope = {search: f.search, cohort: cohort(), group: f.group, reason: f.reason};
  const scopeKey = JSON.stringify(scope);
  if (scopeKey !== state.scopeKey) {
    state.scopeRows = filterRows(state.data.rows, scope);
    // The register under the same search and type, whatever the status or the reason on view: the two numbers of the
    // headline (listings · listings that pass the count rule) never follow the status filter.
    state.registerRows = filterRows(state.data.rows, {search: f.search, group: f.group, cohort: 'all'});
    // What the other status holds under the same search and type, beside a reading narrowed to one status.
    state.otherRows = scope.cohort === 'all' ? [] : filterRows(state.data.rows, {search: f.search, group: f.group, cohort: scope.cohort === 'counted' ? 'review' : 'counted'});
    state.scopeKey = scopeKey;
  }
  state.selectedArea = f.province && areaById(f.province) ? f.province : '';
  const area = state.selectedArea ? areaById(state.selectedArea) : null;
  state.baseRows = area ? state.scopeRows.filter(r => r.area === area.id) : state.scopeRows;
  state.insight = summarizeAreaInsight(state.scopeRows, state.index);
  state.focusIds = state.focusAreaIds.length ? state.focusAreaIds : (state.autoFocus && !area ? state.insight.areaIds : []);
  state.rows = state.focusIds.length ? filterAreaRows(state.baseRows, new Set(state.focusIds)) : state.baseRows;
  state.page = 0;
  if (update.modelScope !== state.scopeRows) {
    state.areaModel = buildAreaModel(state.scopeRows, state.index, {unit: unit().one});
    update.modelScope = state.scopeRows;
  }

  // Keep the panel honest: drop a park that left the filtered scope.
  const fallback = () => (area ? {mode: 'area', id: area.id} : overviewPanel());
  if (state.panel.mode === 'park' && !state.scopeRows.some(r => r.id === state.panel.id)) { state.panel = fallback(); state.history = []; }
  if (state.panel.mode === 'area' && (!area || state.panel.id !== area.id)) state.panel = fallback();
  if (state.panel.mode === 'overview' && area) state.panel = fallback();
  if (state.panel.mode !== 'park') { state.selectedId = ''; state.pins?.select(''); state.popup?.remove(); state.popup = null; }
  else state.selectedId = state.panel.id;

  $('filter-count').textContent = activeFilterCount(f) ? String(activeFilterCount(f)) : '';
  $('filter-chips').innerHTML = renderFilterChips(f, {
    cohort: COHORTS, group: Object.fromEntries(state.data.groups.map(g => [g.id, g.th])),
    reason: Object.fromEntries(state.data.reasons.map(x => [x.id, x.th])),
    province: Object.fromEntries(provinceList().map(p => [p.code, p.th]))});
  renderPanel();
  renderLegend();
  if (state.loaded) {
    updatePins();
    updateSpatialLayers();
    if (fit) fitMap();
    else if (state.lastPreset && cameraPreset() !== state.lastPreset) applyPreset(state.map, cameraPreset(), {animate: animate()});
    state.lastPreset = cameraPreset();
  }
  drawChart();
  syncList();
  saveURL();
  announce(`พบ ${num(state.rows.length)} ${unit().one}`);
}

/** Rows with full detail on the map and in the table: the focused rows. */
const detailRows = () => state.rows;

/** Counter + table follow the rows that carry detail. */
function syncList() {
  const rows = detailRows(), u = unit();
  $('result-count').textContent = num(rows.length);
  $('results-title').textContent = `${u.subject}ตามตัวกรอง`;
  const sig = rows.map(r => r.id).join(',');
  if (syncList.sig !== sig) state.page = 0;
  syncList.sig = sig;
  renderTable();
}

function updatePins() {
  if (!state.pins) return;
  const focus = detailRows();
  const selected = state.selectedId ? rowById(state.selectedId) : null;
  const ids = new Set(focus.map(r => r.id));
  const list = selected && !ids.has(selected.id) ? [...focus, selected] : focus;
  // Context = the whole scope (same array while the filters are unchanged → not re-sent); focus symbols cover their own dot.
  state.pins.update(list, {context: state.scopeRows});
  if (state.selectedId) state.pins.select(state.selectedId);
  // Names near the middle of the view follow the same focus rows (the open park has its popup instead).
  state.parkLabels?.update(list, {selectedId: state.selectedId});
}

/* ---------- breadcrumb ---------- */
/** The page part of the tab title, short: what the view lists (the status on view), then the place. */
const TITLE_SUBJECT = Object.freeze({all: 'รายการสวน', counted: 'รายการสวนที่ผ่านเกณฑ์นับ', review: 'รายการสวนที่ยังไม่ผ่านเกณฑ์นับ'});
function renderCrumbs() {
  const {mode, id} = state.panel;
  const province = mode === 'park' ? rowById(id)?.province || '' : $('province').value;
  const crumbs = buildBreadcrumb({province});
  $('crumbs').innerHTML = renderBreadcrumb(crumbs);
  // Tab title: what the view shows, then the product, ≤ 60 characters (LDS FAVICON-01, js/shell/title.js).
  const place = crumbs[crumbs.length - 1].label;
  document.title = pageTitle(mode === 'park' ? rowById(id)?.name || place : `${TITLE_SUBJECT[cohort()]} ${place}`);
  return crumbs;
}

/* ---------- panel ---------- */
const countClassOf = a => state.areaModel?.byId.get(a.id)?.fill || 'var(--scale-count-3)';

function panelCtx() {
  const f = values();
  return {meta: state.data.meta || {}, unit: unit(), index: state.index, filtered: NARROWING.some(k => f[k]), groups: state.data.groups,
    reason: state.data.reasons.find(x => x.id === f.reason) || null};
}

/* ---------- children aged 0–14 in the area ---------- */
/** The name a trend file's area reads under: ประเทศไทย or the province (English where it exists). */
function trendName(at, lang = LANG) {
  if (at === 'TH') return lang === 'en' ? 'Thailand' : 'ประเทศไทย';
  const p = provinceByCode(String(at).split('/')[0]);
  return (lang === 'en' ? p?.en : p?.th) || at;
}
/**
 * The reading for the overview (the country) or a province, with the source for the provenance line: the area's
 * children aged 0–14 whatever the filters, because the files count people, never parks. Starts the load of the place's
 * population pack when it is not in yet (one file, the three measures); the line and the share show once it is.
 */
function trendCtx(province = '') {
  const at = trendAt({province});
  const file = contextFile(at);
  const pack = state.trend.docs.get(file);
  if (!pack) { loadTrend(file); return null; }
  const docs = contextDocs(pack);
  if (!docs.young) return null;
  const html = trendBlocks(docs, at, {chip: state.trendChip, t: state.t, nameOf: trendName, lang: LANG});
  return html ? {html, source: trendSource(docs.young, LANG)} : null;
}
/** Fetch one file once; a failure is said once (`trend`) and the views go on without the section. */
function loadTrend(file) {
  const t = state.trend;
  if (t.docs.has(file) || t.loading.has(file) || t.failed.has(file)) return;
  t.loading.add(file);
  fetchJSON(file, {timeout: 90000})
    .then(pack => {
      const docs = contextDocs(pack);
      for (const [key, m] of Object.entries(MEASURES)) if (!validTrend(docs[key], m.id)) throw new Error(`Invalid trend file ${file}`);
      t.docs.set(file, pack);
      if (state.data) renderPanel();
    })
    // A 404 is a site that does not carry the shared file (a site that publishes only some of the demos): the section is
    // not offered there, nothing is missing. Any other failure is said once.
    .catch(e => { t.failed.add(file); if (e?.status !== 404) partial('trend'); console.warn('trend', e); })
    .finally(() => t.loading.delete(file));
}
/** A range chip: redraw the reading with that range and keep the keyboard on the chip pressed. */
function setTrendChip(chip) {
  state.trendChip = chip;
  renderPanel();
  document.querySelector(`#panel-view [data-trend-chip="${CSS.escape(chip)}"]`)?.focus({preventScroll: true});
}

/** The Aha of a user-chosen focus: the chosen provinces and the rows in them. */
function explicitInsight() {
  const areas = state.focusAreaIds.map(areaById).filter(Boolean).map(a => {
    const n = state.rows.filter(r => r.area === a.id && r.total).length;
    return {...a, count: n, value: n};
  });
  const value = areas.reduce((s, a) => s + a.value, 0);
  return {...state.insight, areas, areaIds: areas.map(a => a.id), count: value, value, single: null, spread: null};
}

/** The register's two numbers under the search and type filters: listings · listings that pass the count rule. */
function registerOf() {
  const s = summarize(state.registerRows);
  return {listed: s.listed, counted: s.counted, review: s.review};
}

function renderPanel() {
  const view = $('panel-view');
  const {mode, id} = state.panel;
  renderCrumbs();
  const groups = state.data.groups, reasons = state.data.reasons, ctx = panelCtx();
  if (mode === 'area' || mode === 'overview') ctx.trend = trendCtx(mode === 'area' ? id : '');
  let html = '';
  if (mode === 'area') html = renderArea(buildAreaProfile(state.scopeRows, id, state.index, groups, {reasons, otherRows: state.otherRows}), countClassOf, ctx);
  else if (mode === 'park') html = renderPark(buildParkDetail(rowById(id), {scopeRows: state.scopeRows, index: state.index, groups, allRows: state.data.rows}), ctx);
  if (!html) {
    const overview = buildOverview(state.scopeRows, state.index, {groups, reasons});
    const insight = focusMode() === 'explicit' ? explicitInsight() : state.insight;
    html = renderOverview({insight, summary: summarize(state.scopeRows), overview, focusMode: focusMode(), classOf: countClassOf, register: registerOf(), ctx});
    renderMapAha(insight);
  } else {
    $('map-aha').hidden = true;
  }
  view.innerHTML = html;
  view.dataset.mode = mode;
  $('panel').dataset.mode = mode;
  const key = `${mode}:${id}:${$('province').value}:${cohort()}`;
  $('sheet-back').hidden = state.panel.mode === 'overview';
  // A new subject opens the phone sheet at its resting height (short for a park or a province).
  if (key !== renderPanel.lastKey) { $('panel').scrollTop = 0; setSheet(restSheet()); state.readerPitch = false; state.readerMovedAt = 0; }
  renderPanel.lastKey = key;
}

/**
 * The phone dock's finding: the register's two numbers (listings · listings that pass the count rule) and how many do
 * not pass yet, then the province with the most listings of the reading. Hidden while the sheet is open or the
 * selection has no listing.
 */
function renderMapAha(insight) {
  const el = $('map-aha'), u = unit(), reg = registerOf();
  if (!state.scopeRows.length) { el.hidden = true; return; }
  const mode = focusMode();
  el.hidden = $('panel').classList.contains('is-open');
  const crumb = `<p class="map-aha-crumb">${esc(breadcrumbText(buildBreadcrumb({})))}</p>`;
  const names = insight.areas.map(a => esc(a.name)).join(' · ');
  const lead = insight.areas.length ? `<p>มากที่สุด: ${names} <span class="nowrap">${num(insight.value)} จาก ${num(insight.total)} ${esc(u.one)}</span></p>` : '';
  // The phone's first screen says how many do not pass yet too (the panel says it under its headline).
  const rest = reg.review ? ` · <span class="nowrap">${num(reg.review)} ยังไม่ผ่าน</span>` : '';
  const button = !insight.areas.length ? '' : mode === 'auto'
    ? '<button type="button" class="btn" data-action="clear-focus">ดูทุกพื้นที่</button>'
    : '<button type="button" class="btn primary" data-action="explore-top">โฟกัส</button>';
  el.innerHTML = mode === 'explicit'
    ? `<div>${crumb}<h2>โฟกัส ${num(insight.areas.length)} จังหวัด</h2><p>${names} · ${num(insight.value)} ${esc(u.one)}</p></div><button type="button" class="btn" data-action="clear-focus">ดูทุกพื้นที่</button>`
    : `<div>${crumb}<h2><span class="nowrap">${num(reg.listed)} รายการในทะเบียนวิจัย</span> · <span class="nowrap">${num(reg.counted)} ผ่านเกณฑ์นับ</span>${rest}</h2>${lead}</div>${button}`;
}

function pushHistory() {
  state.history.push({...state.panel, province: $('province').value});
  if (state.history.length > 20) state.history.shift();
}

function goBack() {
  // Every level change is a browser history entry (citymeter-shell): go up the way the browser's button does.
  if (nav.canGoBack()) { nav.back(); return; }
  const previous = state.history.pop();
  if (!previous) { $('province').value = ''; state.panel = overviewPanel(); update({fit: true}); return; }
  $('province').value = previous.province || '';
  state.panel = {mode: previous.mode, id: previous.id};
  update({fit: true});
}

/** Open a province: its listings of the reading, framed whole. */
function selectArea(id, {fromMap = false} = {}) {
  const area = areaById(provinceCodeFrom(id) || id);
  if (!area) return;
  if (state.panel.mode !== 'area' || state.panel.id !== area.id) pushHistory();
  $('province').value = area.id;
  state.focusAreaIds = [];
  state.panel = {mode: 'area', id: area.id};
  update();
  if (!fromMap) openMobilePanel();
  if (state.loaded) fitRecord(area, {maxZoom: 12});
  announce(areaLabel(area));
}

function parkPopup(r) {
  const wrap = document.createElement('div');
  wrap.className = 'popup-card';
  const meta = [state.data.groups[r.group]?.th, districtText(r), ...statusParts(r).slice(0, 2), verifiedPoint(r) ? '' : pointWord(r)].filter(Boolean).join(' · ');
  wrap.innerHTML = `<div class="popup-identity">${cueMarkup(r.series, {className: verifiedPoint(r) ? '' : 'is-open'})}<div><h3>${esc(r.name || 'ไม่มีชื่อ')}</h3>${subLine(r, 'popup-branch', 'p')}</div></div>
    <p class="popup-meta">${esc(meta)}</p>`;
  return wrap;
}

/**
 * Open a listing. One with a point is looked at in 3D: a square round the point in two-point perspective, zoomed to
 * fit (wider round a position that is not verified), from every way in (pin, list, table, search, URL). One without a
 * point frames its province.
 */
function selectPark(id, {fly = true, showPopup = false, fromPin = false} = {}) {
  const r = rowById(id);
  if (!r) return;
  if (hasPoint(r)) ensure3d();
  if (state.panel.mode !== 'park') pushHistory();
  // A listing outside the filters: clear the narrowing filters (and the status filter that leaves it out) to keep it in scope.
  const outside = !state.scopeRows.includes(r);
  if (outside) { for (const k of NARROWING) $(k).value = ''; if (cohort() !== 'all' && r.cohort !== cohort()) { $('cohort').value = DEFAULT_COHORT; refreshOptionCounts(); } }
  state.panel = {mode: 'park', id};
  state.selectedId = id;
  if (outside) update();
  else {
    renderPanel();
    syncList();
    saveURL();
    if (state.loaded) { updatePins(); updateSpatialLayers(); state.pins?.select(id); }
  }
  state.popup?.remove(); state.popup = null;
  if (!fromPin || mobilePortrait()) openMobilePanel({frame: false});
  if (state.loaded) {
    state.framed = null;
    if (hasPoint(r)) {
      frameFocus();
      if (showPopup && !mobilePortrait()) {
        state.popup = new maplibregl.Popup({maxWidth: '280px', offset: 14, closeButton: true}).setLngLat([r.longitude, r.latitude]).setDOMContent(parkPopup(r)).addTo(state.map);
      }
    } else if (fly) {
      // No point: frame the province the listing's source declares.
      const record = areaById(r.province);
      if (record) fitRecord(record, {maxZoom: 12});
    }
    state.lastPreset = cameraPreset();
  }
  announce(`เลือก ${r.name || ''}`);
}

/* ---------- park camera ---------- */

/** The closest the park camera goes (the squares it frames and shapes are js/model.js frameBoxOf and PARK_REACH_M). */
const PARK_MAX_ZOOM = 17;
/** Refits of one frame when the free box or the ground under it changes; never after the user has moved the map. */
const MAX_REFITS = 3, MAX_GROUND_REFITS = 3;

/**
 * What the park camera looks at: the open listing's point ({id, anchor: [lon, lat], box}); null without a point. `box`
 * is how far each way the frame reaches: wider round a position that is not verified.
 */
function focusTarget() {
  if (state.panel.mode !== 'park') return null;
  const r = rowById(state.panel.id);
  return hasPoint(r) ? {id: `park:${r.id}`, anchor: [r.longitude, r.latitude], box: frameBoxOf(r)} : null;
}

/**
 * The fit points of a target: a square round the point (its `box` each way), on the ground and 12 m above it, so the
 * frame holds the point with its surroundings. Not the park's outline: the dataset publishes none.
 */
function focusShape(target = focusTarget()) {
  if (!target) return {points: []};
  const ground = state.map?.terrain && state.view3d ? groundAt(state.map, target.anchor) : null;
  const points = squareAround(target.anchor[0], target.anchor[1], target.box).slice(0, 4).flatMap(([x, y]) => (
    ground === null ? [[x, y, 0], [x, y, 12]] : [[x, y, 0, ground], [x, y, 12, ground]]));
  return {points};
}

/**
 * The free part of the map in container pixels: below the toolbar, above whatever covers the bottom (Aha card,
 * legend, chart tray, table, open phone sheet), left of the zoom control.
 */
function visibleBox() {
  const el = $('map'), r = el.getBoundingClientRect();
  const W = el.clientWidth, H = el.clientHeight;
  const shown = x => x && !x.hidden && x.offsetHeight > 0 && getComputedStyle(x).display !== 'none';
  let top = document.querySelector('.map-toolbar').getBoundingClientRect().bottom - r.top + 10;
  let bottom = H - 10;
  for (const x of [$('insights'), $('results'), $('map-legend'), $('map-aha')]) if (shown(x)) bottom = Math.min(bottom, x.getBoundingClientRect().top - r.top - 10);
  if (sheetOpen()) bottom = Math.min(bottom, window.innerHeight - $('panel').offsetHeight - r.top - 10);
  let right = W - 12;
  // The map controls hold the top-right corner only: they bound the box on the right only where they reach into it.
  const ctrl = el.querySelector('.maplibregl-ctrl-top-right');
  if (ctrl?.offsetWidth && ctrl.getBoundingClientRect().bottom - r.top > top) right = Math.min(right, ctrl.getBoundingClientRect().left - r.left - 8);
  const left = 12;
  if (bottom - top < 140) top = Math.max(4, bottom - 140); // very short screens borrow the toolbar strip
  return {left, top, right: Math.max(left + 120, right), bottom: Math.max(top + 120, bottom)};
}

/**
 * Park camera: the square round the open park's reference point fills the free part of the map, in two-point
 * perspective in 3D and flat in 2D. Returns false when the open panel has nothing to frame.
 */
function frameFocus({instant = false} = {}) {
  const map = state.map;
  if (!map || !state.loaded || !twoPoint()) return false;
  const target = focusTarget();
  const shape = focusShape(target);
  if (!target || !shape.points.length) return false;
  const box = visibleBox();
  state.userCamera = false;
  const same = state.framed?.id === target.id;
  // The ground the frame was computed on (0 off terrain or before its DEM tile arrives): onGroundChange refits when it moves.
  state.framed = {id: target.id, refits: same ? state.framed.refits : 0, groundRefits: same ? state.framed.groundRefits || 0 : 0, ground: groundAt(map, target.anchor), box};
  if (!state.view3d) {
    const [q0] = shape.points;
    const b = shape.points.reduce((acc, q) => acc.extend([q[0], q[1]]), new maplibregl.LngLatBounds([q0[0], q0[1]], [q0[0], q0[1]]));
    const W = map.getContainer().clientWidth, H = map.getContainer().clientHeight;
    fitPitched(map, b, {preset: 'plan', padding: {top: box.top, left: box.left, right: W - box.right, bottom: H - box.bottom}, maxZoom: PARK_MAX_ZOOM, minZoom: 13, animate: animate() && !instant});
    return true;
  }
  fitBuilding(map, shape.points, {box, bearing: map.getBearing(), alternates: [], maxZoom: PARK_MAX_ZOOM, animate: animate() && !instant});
  return true;
}

/**
 * The ground changed under the park being looked at (terrain on or off, its DEM tiles arrived): the camera frames it
 * again on the ground as drawn — unless the user moved the map.
 */
function onGroundChange() {
  if (!state.loaded) return;
  const target = twoPoint() ? focusTarget() : null;
  if (!target || !state.framed || state.framed.id !== target.id || state.userCamera || (state.framed.groundRefits || 0) >= MAX_GROUND_REFITS) return;
  if (Math.abs(groundAt(state.map, target.anchor) - (state.framed.ground || 0)) < 3) return; // the frame still holds
  state.framed.groundRefits = (state.framed.groundRefits || 0) + 1;
  frameFocus();
}

/**
 * The free box changed after the park was framed — the legend re-rendered for the new zoom, a tray or a sheet: frame it
 * again in the box it now has, unless the user moved the map.
 */
function refitOnNewBox() {
  const target = twoPoint() ? focusTarget() : null;
  const framed = state.framed;
  if (!target || !framed?.box || framed.id !== target.id || state.userCamera || framed.refits >= MAX_REFITS) return;
  const b = visibleBox(), f = framed.box;
  if (Math.max(Math.abs(b.top - f.top), Math.abs(b.bottom - f.bottom), Math.abs(b.left - f.left), Math.abs(b.right - f.right)) < 8) return;
  framed.refits++;
  frameFocus();
}

/** Focus the leading province of the current scope (auto mode, ?focus=top). */
function exploreTop() { state.autoFocus = true; state.focusAreaIds = []; update({fit: true}); closeMobilePanel(); }
/** Show every province with detail (no quiet context): the default view, a clean address. */
function clearFocus() { state.autoFocus = false; state.focusAreaIds = []; update({fit: true}); }

function resetToOverview({fit = true} = {}) {
  state.focusAreaIds = [];
  $('province').value = '';
  state.panel = overviewPanel();
  state.history = [];
  update({fit});
}

function clearFilter(key) {
  if (key === 'all') { $('filters').reset(); $('cohort').value = DEFAULT_COHORT; refreshOptionCounts(); resetToOverview(); return; }
  if (key === 'cohort') { $('cohort').value = DEFAULT_COHORT; refreshOptionCounts(); }
  else if (FIELDS.includes(key)) $(key).value = '';
  if (key === 'province') { state.panel = overviewPanel(); state.history = []; }
  update({fit: key !== 'search'});
}

/** A reason bar in a panel: filter to the listings that wait for that reason, staying in the open province. */
function filterReason(id) {
  if (![...$('reason').options].some(o => o.value === id)) return;
  $('reason').value = id;
  if (cohort() === 'counted') { $('cohort').value = DEFAULT_COHORT; refreshOptionCounts(); }
  state.focusAreaIds = [];
  state.history = [];
  const keep = state.panel.mode === 'area';
  if (!keep) state.panel = overviewPanel();
  update({fit: !keep});
}

/** A group bar in a panel: filter to that group, staying in the open province. */
function filterGroup(id) {
  if (![...$('group').options].some(o => o.value === id)) return;
  $('group').value = id;
  state.focusAreaIds = [];
  state.history = [];
  const keep = state.panel.mode === 'area';
  if (!keep) state.panel = overviewPanel();
  update({fit: !keep});
}

/**
 * The status on view (ทุกรายการ | ผ่านเกณฑ์นับ | ยังไม่ผ่านเกณฑ์นับ): the map, legend, labels, finding, ranks, charts
 * and the table switch together; an open province stays open. A reason belongs to the listings that do not pass, so it
 * is cleared when the reading turns to the ones that do.
 */
function setCohort(value) {
  const next = COHORTS[value] ? value : DEFAULT_COHORT;
  if (next === cohort() && !(next === 'all' && $('reason').value)) return;
  $('cohort').value = next;
  if (next !== 'review') $('reason').value = '';
  refreshOptionCounts();
  state.focusAreaIds = [];
  if (state.panel.mode === 'park') state.panel = state.selectedArea ? {mode: 'area', id: state.selectedArea} : overviewPanel();
  update({fit: state.panel.mode === 'overview'});
  announce(COHORTS[next]);
}

function onPanelAction(event) {
  const chip = event.target.closest('[data-trend-chip]');
  if (chip) { setTrendChip(chip.dataset.trendChip); return; }
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const {action, id, value} = target.dataset;
  switch (action) {
    case 'select-area': selectArea(id); break;
    case 'select-park': selectPark(id); break;
    case 'filter-group': filterGroup(value); break;
    case 'filter-reason': filterReason(value); break;
    case 'set-cohort': setCohort(value); break;
    case 'back': goBack(); break;
    case 'explore-top': exploreTop(); break;
    case 'clear-focus': clearFocus(); break;
    // An empty selection under the filters: keep the filters, leave the province, fit to where they match.
    case 'leave-area': resetToOverview(); announce('แสดงทุกพื้นที่ตามตัวกรอง'); break;
    case 'open-charts': if (value) { state.view = value; saveURL(); } openInsights(true); closeMobilePanel(); break;
    case 'open-table': $('results').hidden = false; if (renderTable.stale) renderTable(); closeMobilePanel(); $('toggle-table').focus({preventScroll: true}); break;
    case 'clear-filter': clearFilter(id); break;
    case 'crumb-country': resetToOverview(); break;
    case 'crumb-province': selectArea(id); break;
    case 'crumb-expand': { const ol = target.closest('.crumbs'); ol.classList.add('is-expanded'); target.setAttribute('aria-expanded', 'true'); ol.querySelector('.crumb:not(.crumb-more)')?.focus({preventScroll: true}); break; }
    default: break;
  }
}

/* ---------- legend ---------- */
/** Hillshade in the theme's basemap tones (foundation colours, never data colours). */
function terrainColors() {
  const dark = theme() === 'dark';
  return dark
    ? {shadow: cssVar('--basemap-sky') || '#0D1418', highlight: cssVar('--basemap-label-quiet') || '#8D9D99', accent: cssVar('--basemap-sky') || '#0D1418', dark}
    : {shadow: cssVar('--basemap-label') || '#5F635A', highlight: cssVar('--basemap-halo') || '#F6F7F3', accent: cssVar('--basemap-label-quiet') || '#7B877D', dark};
}

/**
 * Key of the park symbols: filled = the reference point the register selected, open = a position not verified (the
 * shape and colour say the group).
 */
function pinKeyHTML() {
  const series = state.data?.groups?.[0]?.series || 1;
  return `<span class="size-step">${cueMarkup(series)}<span>${POINT_WORDS.reference}</span></span><span class="size-step">${cueMarkup(series, {className: 'is-open'})}<span>${POINT_WORDS.source}</span></span>`;
}

/** Map status: pin + number in view (icons instead of long text); the sentence is the title. */
function renderMapStatus(stats) {
  const el = $('map-status');
  const text = `รายการที่มีหมุดในจอ ${num(stats.focusInView)} รายการ${stats.contextRows ? ` · นอกโฟกัส ${num(stats.contextRows)} รายการ` : ''}`;
  el.innerHTML = `<i class="pictogram pic-maps" aria-hidden="true"></i><span class="data-number">${num(stats.focusInView)}</span> ในจอ`;
  el.title = text;
  el.setAttribute('aria-label', text);
  // The legend names only what is on the map: grey dots when a focus leaves listings outside it, buildings from the
  // zoom at which they are drawn (the default view is the whole country, with neither).
  const context = document.querySelector('.legend-context-item'), buildings = document.querySelector('.legend-massing-item');
  if (context) context.hidden = !stats.contextRows;
  if (buildings) buildings.hidden = !(stats.zoom >= FOCUS_MIN_ZOOM);
}
function renderLegend() {
  const u = unit(), steps = $('legend-steps'), m = state.areaModel;
  $('legend-title').textContent = `จังหวัด · ${u.label}`;
  // All 41 LDS samples with value ticks (the family's standing rule), plus the no-data swatch: a province without a
  // listing an area total adds is not covered yet, never zero.
  steps.innerHTML = m?.ramp?.levels.length
    ? `${rampLegendHTML(m.ramp, {zero: m.zeroCount > 0, zeroTitle: `ยอดพื้นที่ 0 · มีรายการที่ไม่รวมในยอด ${num(m.zeroCount)} จังหวัด`})}${m.noDataCount ? `<span class="legend-step ramp-nodata" title="ยังไม่มี${esc(u.subject)}ในทะเบียน ${num(m.noDataCount)} จังหวัด"><i class="legend-nodata" aria-hidden="true"></i>ยังไม่มี</span>` : ''}`
    : `<span class="hint">${state.scopeRows.length ? 'รายการตามตัวกรองนี้ไม่รวมในยอดพื้นที่' : `ไม่มี${esc(u.subject)}ในตัวกรองนี้`}</span>`;
  spaceTicks(steps);
  $('legend-areas').title = `${u.label}ต่อจังหวัด (ยอดพื้นที่) · สีเข้ม = มาก · ลายทแยง = ยังไม่มีในทะเบียน`;
  $('legend-pin-label').innerHTML = pinKeyHTML();
  const terrainItem = $('legend-terrain');
  if (terrainItem) terrainItem.hidden = !state.terrainActive;
  const panel = document.querySelector('.map-panel');
  panel.dataset.metric = 'count';
  panel.classList.toggle('is-3d', state.view3d);
}

/* ---------- charts ---------- */
let chartDispose = null;
function drawChart() {
  if (!state.data) return;
  chartDispose?.(); chartDispose = null;
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-selected', String(b.dataset.view === state.view));
  $('chart').setAttribute('aria-labelledby', 'tab-' + state.view);
  const u = unit();
  const narrowed = state.selectedArea || state.focusIds.length;
  $('chart-scope').textContent = `${num(summarize(state.scopeRows).count)} ${u.one}ในยอดพื้นที่${narrowed ? ' · ทุกจังหวัด' : ''}`;
  if ($('insight-content').hidden) return;
  chartDispose = renderInsightChart({elementId: 'chart', view: state.view, rows: state.scopeRows, index: state.index, groups: state.data.groups,
    theme: theme(), selectedAreaId: state.selectedArea, unit: u},
  selection => { if (selection.type === 'area') selectArea(selection.id, {fromMap: true}); });
}

function openInsights(open) {
  $('insight-content').hidden = !open;
  $('insights').classList.toggle('is-collapsed', !open);
  $('toggle-insights').setAttribute('aria-expanded', String(open));
  $('toggle-insights').textContent = open ? 'ย่อกราฟ' : 'เปิดกราฟ';
  requestAnimationFrame(() => { syncBottomPanel(); drawChart(); });
}

function syncBottomPanel() {
  const tray = $('insights');
  if (!tray) return;
  document.documentElement.style.setProperty('--bottom-panel-height', `${tray.getBoundingClientRect().height}px`);
  state.pins?.layout();
  state.labels?.layout();
}

/* ---------- table ---------- */
function areaCell(r) {
  const province = provinceByCode(r.province)?.th || '';
  const district = districtText(r);
  return `${esc(province)}${district ? `<small>${esc(district)}</small>` : ''}`;
}

/** The status of a listing in the table: its word, then the reason (and whether an area total adds it) in small type. */
function statusCell(r) {
  const [word, ...rest] = statusParts(r);
  return `${esc(word)}${rest.length ? `<small>${esc(rest.join(' · '))}</small>` : ''}`;
}

function renderTable() {
  if ($('results').hidden && renderTable.done) { renderTable.stale = true; return; }
  renderTable.done = true; renderTable.stale = false;
  const pageSize = 25, start = state.page * pageSize;
  const list = detailRows(), u = unit();
  if (!renderTable.sorted || renderTable.source !== list) { renderTable.sorted = orderRows(list); renderTable.source = list; }
  const rs = renderTable.sorted.slice(start, start + pageSize);
  $('result-rows').innerHTML = rs.map(r => `<tr>
      <td><button type="button" class="row-name brand-row" data-id="${esc(r.id)}">${cueMarkup(r.series, {className: 'row-cue'})}<span>${esc(r.name || 'ไม่มีชื่อ')}</span></button><small>${esc(state.data.groups[r.group]?.th || '')}</small></td>
      <td>${areaCell(r)}</td>
      <td>${statusCell(r)}</td>
      <td>${r.access ? esc(r.access.th) : '<span class="hint">—</span>'}</td>
      <td>${hasPoint(r) ? esc(pointWord(r)) : '<span class="hint">—</span>'}</td></tr>`).join('') ||
    `<tr><td colspan="5">ไม่พบ${esc(u.subject)}ตามตัวกรอง</td></tr>`;
  $('page-label').textContent = list.length ? `${num(start + 1)}–${num(Math.min(start + pageSize, list.length))} / ${num(list.length)}` : `0 ${u.one}`;
  $('prev-page').disabled = state.page === 0;
  $('next-page').disabled = start + pageSize >= list.length;
  for (const b of $('result-rows').querySelectorAll('[data-id]')) b.onclick = () => { selectPark(b.dataset.id); $('panel').scrollTop = 0; };
}

/* ---------- map ---------- */
function cameraPadding() {
  const height = $('map').clientHeight, panel = $('insights').getBoundingClientRect().height;
  const edge = Math.min(48, Math.max(12, (height - panel) / 6));
  const mapTop = $('map').getBoundingClientRect().top, toolbar = document.querySelector('.map-toolbar').getBoundingClientRect();
  const aha = $('map-aha'), legend = $('map-legend');
  const chromeTop = !aha.hidden && aha.offsetHeight ? aha.getBoundingClientRect().top : legend.offsetHeight ? legend.getBoundingClientRect().top : null;
  let bottom = chromeTop != null ? height - (chromeTop - mapTop) + 12 : panel + edge;
  if (mobilePortrait() && $('panel').classList.contains('is-open')) bottom = Math.max(bottom, Math.round($('panel').getBoundingClientRect().height) - (window.innerHeight - height - mapTop) + 8);
  return {top: Math.max(edge, toolbar.bottom - mapTop + 12), left: edge, right: edge, bottom: Math.min(height * 0.7, bottom)};
}

function vertices(features) {
  const out = [];
  const walk = v => { if (typeof v[0] === 'number') out.push(v); else v.forEach(walk); };
  for (const f of features) walk(f.geometry.coordinates);
  return out;
}
/** Containment points of a record: its outline when loaded, else its bbox corners (the index has every bbox). */
function recordPoints(record) {
  if (record?.feature) return vertices([record.feature]);
  const b = recordBounds(record);
  return b ? [[b[0][0], b[0][1]], [b[1][0], b[0][1]], [b[1][0], b[1][1]], [b[0][0], b[1][1]]] : [];
}
/** LngLatBounds around [[w, s], [e, n]] boxes, or null. */
function boundsOf(boxes) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const b of boxes) if (b) { w = Math.min(w, b[0][0]); s = Math.min(s, b[0][1]); e = Math.max(e, b[1][0]); n = Math.max(n, b[1][1]); }
  return Number.isFinite(w) ? new maplibregl.LngLatBounds([w, s], [e, n]) : null;
}
const countryBox = () => {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const p of state.index.provinces) if (p.bbox) { w = Math.min(w, p.bbox[0]); s = Math.min(s, p.bbox[1]); e = Math.max(e, p.bbox[2]); n = Math.max(n, p.bbox[3]); }
  return Number.isFinite(w) ? [[w, s], [e, n]] : [[97.34, 5.61], [105.64, 20.47]];
};

/** Frame provinces in plan (a province is wider than a city scene: the 3D presets start at a park). */
function fitRecords(records, {maxZoom = 12, instant = false} = {}) {
  const bounds = boundsOf(records.map(recordBounds));
  if (!bounds) return;
  fitPitched(state.map, bounds, {preset: 'plan', padding: cameraPadding(), maxZoom, minZoom: 4, animate: animate() && !instant, points: records.flatMap(recordPoints), shift: mobilePortrait() ? -0.08 : null});
}
const fitRecord = (record, opts) => fitRecords([record], opts);

function fitCountry({instant = false} = {}) {
  fitPitched(state.map, boundsOf([countryBox()]), {preset: 'plan', padding: cameraPadding(), maxZoom: 7, minZoom: 4, animate: animate() && !instant});
}

function fitMap({instant = false} = {}) {
  if (!state.loaded) return;
  // A park with a reference point: the park camera (two-point, zoomed to fit) — before the province it was opened from.
  if (frameFocus({instant})) return;
  if (state.panel.mode === 'park') {
    const record = areaById(rowById(state.panel.id)?.province);
    if (record) { fitRecord(record, {instant}); return; }
  }
  const area = state.selectedArea ? areaById(state.selectedArea) : null;
  if (area) { fitRecord(area, {instant}); return; }
  const focus = state.focusIds.map(areaById).filter(Boolean);
  if (!focus.length) { fitCountry({instant}); return; }
  fitRecords(focus, {instant});
}

/**
 * Labels: the selection and the focus first, then the other provinces of the scope with the most of the measure as
 * quiet chips (bounded: fewer on a phone). Each chip carries the value and a swatch of its ramp colour (the legend link).
 * A province at zero under the current filters (the search too) gets no label — only its ground on the map and its row
 * in the table — unless it is the selected province (js/map-layers.js#labelPool).
 */
function areaLabelItems() {
  const m = state.areaModel;
  if (!m) return [];
  const u = unit(), zoom = state.map?.getZoom?.() ?? 6;
  const focus = new Set(state.selectedArea ? [state.selectedArea] : state.focusIds);
  const pool = labelPool(m.areas, {selected: state.selectedArea});
  const byRank = (a, b) => b.value - a.value || a.name.localeCompare(b.name, 'th');
  // Close in (a province fills the screen): the provinces on screen keep their label first, so the neighbouring
  // จังหวัด is one click away (refreshed on moveend).
  const near = zoom >= FILL_MAX_ZOOM ? pool.filter(a => !focus.has(a.id) && state.labelView.has(a.id)).sort(byRank).slice(0, mobilePortrait() ? 4 : 12) : [];
  const nearIds = new Set(near.map(a => a.id));
  const quietLimit = zoom >= FILL_MAX_ZOOM ? 0 : focus.size ? (mobilePortrait() ? 4 : 14) : (mobilePortrait() ? 10 : 30);
  const others = quietLimit ? pool.filter(a => !focus.has(a.id) && !nearIds.has(a.id)).sort(byRank).slice(0, quietLimit) : [];
  const ordered = [...pool.filter(a => focus.has(a.id)), ...near, ...others];
  return ordered.map(a => ({id: a.id, name: a.name, value: labelFigure(a, num), state: a.state, quiet: focus.size > 0 && !focus.has(a.id),
    selected: a.id === state.selectedArea, center: zoom >= FILL_MAX_ZOOM && state.labelView.has(a.id) ? state.labelView.get(a.id) : a.label, swatch: a.fill || '',
    title: a.state === 'no_data' ? `${a.name} · ยังไม่มี${u.subject}ตามตัวกรองนี้` : `${a.name} · ${num(a.value)} ${u.one}`}));
}

/**
 * Frames on screen and a visible anchor for each (after every camera move, close in): its own label point when that is
 * on screen, else the grid point over the free part of the map that lies in the frame and is nearest its label point.
 * A neighbour whose centre is off screen still gets a label where it is visible.
 */
function refreshLabelView() {
  const map = state.map, m = state.areaModel;
  if (!map || !m || !state.index) return;
  state.locateArea ||= areaLocator(state.index);
  const el = map.getContainer(), w = el.clientWidth, h = el.clientHeight, zoom = map.getZoom();
  const top = 56, bottom = Math.min(h * 0.45, labelBottomSpace() + 8), left = 16, right = w - 16;
  const free = q => q.x >= left && q.x <= right && q.y >= top && q.y <= h - bottom;
  const best = new Map();
  if (zoom >= FILL_MAX_ZOOM) {
    const vb = map.getBounds(), W = vb.getWest(), E = vb.getEast(), S = vb.getSouth(), N = vb.getNorth();
    for (const a of m.areas) {
      if (!a.count || !Array.isArray(a.label)) continue;
      const [x, y] = a.label;
      if (x < W || x > E || y < S || y > N) continue;
      if (free(map.project(a.label))) best.set(a.id, {center: a.label, d: 0});
    }
    const cols = 9, rows = 6;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const sx = left + ((i + 0.5) / cols) * (right - left), sy = top + ((j + 0.5) / rows) * (h - bottom - top);
      const ll = map.unproject([sx, sy]).toArray();
      const id = state.locateArea(ll);
      const a = id && best.get(id)?.d !== 0 ? areaById(id) : null;
      if (!a) continue;
      const lp = Array.isArray(a.label) ? map.project(a.label) : {x: sx, y: sy};
      const d = Math.hypot(lp.x - sx, lp.y - sy);
      if (!best.has(id) || d < best.get(id).d) best.set(id, {center: ll, d});
    }
  }
  const key = `${zoom >= FILL_MAX_ZOOM ? 1 : 0}|${[...best].map(([id, b]) => `${id}:${b.center.map(v => v.toFixed(5)).join(',')}`).sort().join('|')}`;
  if (key === refreshLabelView.key) return;
  refreshLabelView.key = key;
  state.labelView = new Map([...best].map(([id, b]) => [id, b.center]));
  state.labels?.update(state.showAreas ? areaLabelItems() : [], {visible: state.showAreas});
}
function scheduleLabelView() {
  clearTimeout(scheduleLabelView.timer);
  scheduleLabelView.timer = setTimeout(() => { if (state.loaded) { syncMapFocus(); refreshLabelView(); renderLegend(); } }, 60);
}

/**
 * National scale: the AUTOMATIC focus quiets the map only while its province is on screen. Panned or zoomed to another
 * part of the country, the map fills every frame (the panel keeps the Aha); a user-chosen focus or a selected province
 * never releases.
 */
function mapFocusIds() {
  if (focusMode() !== 'auto' || !state.map || !state.loaded) return state.focusIds;
  const b = state.map.getBounds(), w = b.getWest(), e = b.getEast(), s = b.getSouth(), n = b.getNorth();
  const onScreen = state.focusIds.some(id => { const box = areaById(id)?.bbox; return Array.isArray(box) && !(box[2] < w || box[0] > e || box[3] < s || box[1] > n); });
  return onScreen ? state.focusIds : [];
}
/** After a camera move: re-apply the area layers only when the released/kept focus flips. */
function syncMapFocus() {
  const key = mapFocusIds().join(',');
  if (key !== syncMapFocus.key) updateSpatialLayers();
}

/**
 * Massing focus regions: a square round the open park's reference point. A province is far wider than the focus tier
 * can shape, so an open province draws the quiet city tier alone.
 */
function massingRegions() {
  const target = twoPoint() ? focusTarget() : null;
  return target ? [squareAround(target.anchor[0], target.anchor[1], PARK_REACH_M)] : [];
}

function updateSpatialLayers() {
  if (!state.loaded) return;
  // Terrain mode reads the land at hilly sites — also round a park being looked at.
  state.terrain?.setEnabled(state.view3d && state.budget.terrain);
  const focusIds = mapFocusIds();
  syncMapFocus.key = focusIds.join(',');
  state.areaLayers?.update({model: state.areaModel, selectedId: state.selectedArea, focusIds, outlineFocus: true, visible: state.showAreas});
  state.labels?.update(state.showAreas ? areaLabelItems() : [], {visible: state.showAreas});
  renderLegend();
  const target = twoPoint() ? focusTarget() : null;
  const anchors = target ? [target.anchor] : [state.map.getCenter().toArray()];
  state.massing?.update({regions: massingRegions(), hosts: [], anchors, zones: [], enabled: true, city: state.view3d, zoom: state.map.getZoom(), latitude: state.map.getCenter().lat})?.catch(e => console.warn('Massing', e));
  state.pins?.layout();
}

/**
 * One click handler, in priority order: focus pin → province. A click on another จังหวัด moves there at any zoom; a
 * click inside the selected one changes nothing (pan and tilt freely).
 */
function onMapClick(e) {
  const point = e.point;
  const r = state.pins?.hitTest(point);
  if (r) { selectPark(r.id, {fly: false, showPopup: true, fromPin: true}); return; }
  if (!state.showAreas) return;
  const id = state.areaLayers?.hitTest(point) || '';
  if (id && id !== state.selectedArea) selectArea(id, {fromMap: true});
}

/** Pointer feedback (one query per frame): pointer over anything clickable, outline on another province. */
function onMapMove(e) {
  onMapMove.point = e.point;
  if (onMapMove.frame) return;
  onMapMove.frame = requestAnimationFrame(() => {
    onMapMove.frame = 0;
    const map = state.map, p = onMapMove.point;
    if (!map || !state.loaded || !p) return;
    const pinRow = state.pins?.hitTest(p) || null;
    // A park under a fine pointer opens its card (icon chips); leaving it closes the card.
    state.parkLabels?.hover(pinRow);
    let area = '';
    if (!pinRow && state.showAreas && map.getZoom() >= AREA_MIN_ZOOM) {
      area = state.areaLayers?.hitTest(p) || '';
      if (area === state.selectedArea) area = '';
    }
    state.areaLayers?.hover(area);
    map.getCanvas().style.cursor = pinRow || area ? 'pointer' : '';
  });
}

function installSpatialLayers() {
  const map = state.map;
  state.loaded = true;
  // MapLibre 5.6.2 throws in its tile cover when the pitched camera zooms out through 13–14 (js/shell/maplibre-guard.js).
  guardRetainedTiles(map, maplibregl.getVersion?.());
  // After a programmatic ease on terrain MapLibre 5.6.2 stops clamping the centre to the ground (js/shell/maplibre-guard.js).
  guardElevationFreeze(map, maplibregl.getVersion?.());
  const palette = basemapPalette(theme());
  state.areaLayers = installAreaLayers(map, {areas: state.provincesGeo});
  state.massing = installMassing(map, {
    beforeId: MASSING_BEFORE,
    colors: {quiet: palette.massingQuiet, focus: palette.massingFocus, ground: palette.ground, venue: cssVar('--map-active-layer') || undefined},
    tileUrl: t => (state.tileTemplate ? state.tileTemplate.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y) : ''),
    // A phone shapes the focus buildings round the camera only (js/shell/maplibre-guard.js#mapBudget).
    budget: state.budget.level === 'full' ? null : state.budget,
    onResult: result => { $('map-status').dataset.massing = `${result.features || 0}`; },
  });
  state.pins = installBranchPins(map, $('map'), {
    reservedBottom: bottomSpace,
    onSelect: r => selectPark(r.id, {fly: false, showPopup: true, fromPin: true}),
    onHover: (r, el) => state.parkLabels?.hover(r, el),
    // Icon + number; the sentence stays in the title.
    onLayout: stats => renderMapStatus(stats),
  });
  // Terrain mode at hilly sites (js/shell/terrain.js): 3D ground + hillshade.
  try {
    state.terrain = installTerrain(map, {beforeId: 'water', colors: terrainColors(), onChange: active => {
      state.terrainActive = active;
      renderLegend();
      state.labels?.layout();
      onGroundChange();
    }, onLoaded: onGroundChange, site: () => (twoPoint() ? focusTarget()?.anchor || null : null), pool: state.budget.terrainPool});
    state.terrain.setEnabled(state.view3d && state.budget.terrain);
  } catch (e) { state.terrain = null; console.warn('Terrain unavailable', e); }
  state.parkLabels = installParkLabels(map, $('map'), {
    onSelect: r => selectPark(r.id, {fly: false, showPopup: true, fromPin: true}),
    bounds: () => state.pins?.bounds?.() || {left: 0, top: 0, right: map.getContainer().clientWidth, bottom: map.getContainer().clientHeight, exclusions: []},
    radius: (r, zoom) => (zoom >= DETAIL_MIN_ZOOM ? Math.max(4, Math.min(20, pinRadius(zoom))) : pinRadius(zoom)),
    isPhone: mobilePortrait,
    finePointer: () => matchMedia('(hover: hover) and (pointer: fine)').matches,
    groupName: r => state.data.groups[r.group]?.short || state.data.groups[r.group]?.th || '',
  });
  updatePins();
  updateSpatialLayers();
  if (!state.initialCameraDone) {
    state.initialCameraDone = true;
    // A map started again after a lost context returns to where the reader was (a park view is framed anew).
    const resume = state.resumeView; state.resumeView = null;
    // A deep link to a park with a point opens on its reference point.
    if (twoPoint()) frameFocus({instant: true});
    else if (resume) state.map.jumpTo(resume);
    else { fitMap({instant: true}); settleInitialCamera(); }
    state.lastPreset = cameraPreset();
  }
  scheduleLabelView();
  window.dispatchEvent(new CustomEvent('citymeter:map-layers'));
}

/**
 * The first frame is fitted while the map's own chrome is still taking its place (on a phone the dock rises above the
 * attribution once that is measured): this page opens on the whole country, so a dock that moves up afterwards would
 * cover its south. Once the chrome stands still at another place the selection is framed again, clear of it — once,
 * and never after the reader has moved the map or opened a listing.
 */
function settleInitialCamera() {
  const key = () => JSON.stringify(cameraPadding());
  const first = key();
  let tries = 0;
  const check = () => {
    if (!state.loaded || !state.map || state.userCamera || twoPoint()) return;
    if (key() !== first) { fitMap({instant: true}); return; }
    if (++tries < 8) setTimeout(check, 200);
  };
  setTimeout(check, 200);
}

/**
 * The attribution (OpenStreetMap / OpenMapTiles / CityMETER) must stay readable: its live height — expanded on
 * load, compact after the first drag — becomes --attrib-height, which keeps the phone dock above it while it is open.
 * Folded to its (i) button (`is-attrib-compact`) the phone dock drops to the tray and leaves the button its corner.
 */
function trackAttribution(map) {
  const panel = map.getContainer().closest('.map-panel');
  const el = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
  if (!panel || !el) return null;
  const set = () => {
    panel.style.setProperty('--attrib-height', `${Math.ceil(el.getBoundingClientRect().height) + 10}px`);
    panel.classList.toggle('is-attrib-compact', el.classList.contains('maplibregl-compact') && !el.classList.contains('maplibregl-compact-show'));
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null;
  observer?.observe(el);
  if (typeof MutationObserver === 'function') new MutationObserver(set).observe(el, {attributes: true, attributeFilter: ['class']});
  set();
  return observer;
}

/**
 * Ramp tick labels on the ramp's actual width (the phone dock narrows it): a label that would touch the one before it
 * steps aside; the highest value keeps its tick and the one before it steps aside instead (js/scales.js#rampTicks
 * already spaces them for the narrowest ramp; this is the safety net for fonts and widths it cannot know).
 */
function spaceTicks(root) {
  for (const ramp of root?.querySelectorAll('.ramp-ticks') || []) {
    const ticks = [...ramp.querySelectorAll('.ramp-tick')];
    ticks.forEach(t => t.classList.remove('is-crowded'));
    if (ticks.length < 3 || !ramp.offsetWidth) continue;
    const shown = [ticks[0]];
    for (const t of ticks.slice(1)) {
      const last = t === ticks.at(-1);
      while (shown.length > 1 && shown.at(-1).getBoundingClientRect().right + 4 > t.getBoundingClientRect().left) {
        if (!last) break;
        shown.pop().classList.add('is-crowded');
      }
      if (shown.at(-1).getBoundingClientRect().right + 4 > t.getBoundingClientRect().left && !last) { t.classList.add('is-crowded'); continue; }
      shown.push(t);
    }
  }
}

/** The legend's height changes with the ramp (--legend-height); its ticks are spaced again on resize. */
function trackLegend() {
  const panel = document.querySelector('.map-panel'), el = $('map-legend');
  if (!panel || !el) return null;
  const set = () => { panel.style.setProperty('--legend-height', `${Math.ceil(el.offsetParent ? el.getBoundingClientRect().height : 0)}px`); spaceTicks(el); };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null;
  observer?.observe(el);
  set();
  return observer;
}

/**
 * The parts that bound the free box of the park view (visibleBox) can change size after a frame — the legend re-rendered
 * for the new zoom, the trays, the phone sheet: once the camera is still, frame the park again in the box it now has
 * (refitOnNewBox; never re-entered from a fit's own jumps, never after a user camera move).
 */
function watchFreeBox() {
  if (typeof ResizeObserver !== 'function') return null;
  let timer = 0;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!state.loaded || !state.map) return;
      if (state.map.isMoving()) { state.map.once('moveend', later); return; }
      refitOnNewBox();
    }, 150);
  };
  const observer = new ResizeObserver(later);
  for (const el of [$('map'), $('map-legend'), $('insights'), $('results'), $('map-aha'), $('panel')]) if (el) observer.observe(el);
  return observer;
}

/** Thai labels for the map's own controls. */
const MAP_LOCALE = {
  'Map.Title': 'แผนที่สวนสาธารณะ', 'NavigationControl.ZoomIn': 'ซูมเข้า', 'NavigationControl.ZoomOut': 'ซูมออก',
  'NavigationControl.ResetBearing': 'หมุนกลับทิศเหนือ (ลากเพื่อหมุนหรือเอียง)', 'Popup.Close': 'ปิด', 'AttributionControl.ToggleAttribution': 'แสดงหรือซ่อนที่มาของแผนที่',
};

function initMap() {
  if (!window.maplibregl) throw new Error('Map library is unavailable');
  try {
    state.mapTheme = theme();
    // What this device's map may hold (a phone: a lighter canvas, fewer cached tiles, focus buildings round the camera).
    state.budget = mapBudget();
    state.map = new maplibregl.Map({container: 'map', pixelRatio: budgetPixelRatio(state.budget), maxTileCacheZoomLevels: state.budget.cacheZoomLevels, center: BANGKOK.center, zoom: BANGKOK.zoom, pitch: 0, maxPitch: 85, attributionControl: {compact: true}, locale: MAP_LOCALE, style: buildMapStyle(state.mapTheme)});
    state.map.addControl(new maplibregl.NavigationControl({showCompass: true, visualizePitch: true}), 'top-right');
    state.attribObserver = trackAttribution(state.map);
    state.legendObserver ||= trackLegend();
    document.fonts?.ready?.then(() => spaceTicks($('map-legend')));
    state.freeBoxObserver ||= watchFreeBox();
    state.labels = installAreaLabels(state.map, $('map'), {className: 'neighborhood-label', hostId: 'area-labels', hostLabel: 'จังหวัดบนแผนที่', minZoom: 0, verb: 'กดเพื่อดูจังหวัด', onSelect: id => selectArea(id, {fromMap: true}), reservedBottom: labelBottomSpace, maxLabels: 40});
    state.map.on('zoomend', () => { if (state.loaded) renderLegend(); });
    // Coalesced: a camera fit jumps the map many times in one task; the labels follow the last position.
    state.map.on('moveend', scheduleLabelView);
    state.map.on('mouseout', () => { state.areaLayers?.hover(''); });
    state.map.on('style.load', installSpatialLayers);
    state.map.on('click', onMapClick);
    state.map.on('mousemove', onMapMove);
    // A camera move started by the user (drag, pinch, wheel, keys): a later refit never moves the camera again.
    state.map.on('movestart', e => { if (e.originalEvent) state.userCamera = true; });
    // tiltWhenNear: any new move calls the pending tilt off; a pitch gesture makes the pitch the reader's.
    state.map.on('movestart', () => clearTimeout(state.tiltTimer));
    state.map.on('pitchstart', e => { if (e.originalEvent) state.readerPitch = true; });
    state.map.on('moveend', tiltWhenNear);
    for (const type of ['wheel', 'touchend', 'pointerup', 'dblclick']) state.map.getCanvasContainer().addEventListener(type, () => { state.readerMovedAt = Date.now(); }, {passive: true});
    state.map.on('error', e => { watchBasemap.error(e); console.warn('Map resource', e.error?.message || e); });
    state.map.on('sourcedata', watchBasemap.data);
    // A lost WebGL context leaves an empty map: start a new one in the same place (js/shell/maplibre-guard.js#watchContext).
    state.contextWatch = watchContext(state.map, () => restartMap('context-lost'));
    $('map').dataset.budget = state.budget.level;
    fetch(TILEJSON_URL).then(r => r.json()).then(j => { state.tileTemplate = j.tiles?.[0] || ''; if (state.loaded) updateSpatialLayers(); }).catch(e => { partial('basemap'); console.warn('TileJSON', e); });
  } catch (e) {
    dropMap();
    throw e;
  }
}

/** Take the map down (a failed start, a lost context): observers, labels, layers, then the map itself. */
function dropMap() {
  state.loaded = false; state.initialCameraDone = false;
  for (const cleanup of [() => state.contextWatch?.(), () => state.attribObserver?.disconnect(), () => state.labels?.dispose(), disposeSpatial, () => state.map?.remove()]) { try { cleanup(); } catch (err) { console.warn('Map cleanup', err); } }
  state.map = null; state.labels = null; state.contextWatch = null; state.attribObserver = null;
  watchBasemap.reset();
}

/**
 * The basemap's own tiles (roads, water, the buildings of both tiers): when they fail and none has arrived, the page
 * says so (`basemap` in PARTIAL) instead of showing pins on an empty ground; the first tile that arrives takes it back.
 */
const watchBasemap = {
  errors: 0, loaded: false, told: false,
  reset() { this.errors = 0; this.loaded = false; },
  error: e => {
    const w = watchBasemap;
    if (w.loaded || e?.sourceId !== 'openmaptiles') return;
    if (++w.errors >= 3 && !w.told) { w.told = true; partial('basemap'); trouble('basemap-tiles'); }
  },
  data: e => {
    const w = watchBasemap;
    if (w.loaded || e?.sourceId !== 'openmaptiles' || !e.tile || e.tile.state !== 'loaded') return;
    w.loaded = true;
    if (w.told) { w.told = false; window.dispatchEvent(new CustomEvent('citymeter:partial', {detail: {id: 'basemap', resolved: true}})); }
  },
};
/** Tell the launch script the map was in trouble (it keeps the last few for a report and turns the tab lean). */
function trouble(kind, note = '') { window.dispatchEvent(new CustomEvent('citymeter:map-trouble', {detail: {kind, note}})); }

/**
 * A new map in place of one that lost its context (a phone under memory pressure): the launch script marks the tab
 * lean first, so the new map starts with the lighter budget; the camera returns to where it was. Twice at most — a
 * third loss shows the map's own failure card with its button.
 */
function restartMap(reason) {
  if (!state.map) return;
  const view = {center: state.map.getCenter(), zoom: state.map.getZoom(), pitch: state.map.getPitch(), bearing: state.map.getBearing()};
  state.mapRestarts = (state.mapRestarts || 0) + 1;
  trouble(reason, `restart ${state.mapRestarts}`);
  dropMap();
  if (state.mapRestarts > 2) {
    const el = $('map-failure');
    el.hidden = false;
    el.innerHTML = '<p>แผนที่หยุดแสดงผล ข้อมูล ตาราง และกราฟยังใช้งานได้</p><button type="button" class="btn">เปิดแผนที่อีกครั้ง</button>';
    el.querySelector('button').onclick = event => { event.target.disabled = true; state.mapRestarts = 0; startMap(); };
    return;
  }
  state.resumeView = view;
  startMap();
}

async function startMap() {
  const el = $('map-failure');
  try { await loadMapLibrary(); el.hidden = true; initMap(); }
  catch (e) {
    el.hidden = false;
    el.innerHTML = `<p>โหลดแผนที่ไม่สำเร็จ ข้อมูล ตาราง และกราฟยังใช้งานได้</p><p class="hint">${esc(e.message || '')}</p><button type="button" class="btn">ลองโหลดแผนที่ใหม่</button>`;
    el.querySelector('button').onclick = event => { event.target.disabled = true; startMap(); };
    console.warn(e);
  }
}

/**
 * The park view is 3D: a park with a point chosen on the flat map turns the map 3D, as the 3D button does (the caller
 * updates the layers and frames the point). Returns true when it switched.
 */
function ensure3d() {
  if (state.view3d) return false;
  state.view3d = true;
  $('toggle-3d').setAttribute('aria-pressed', 'true');
  renderLegend();
  return true;
}

/**
 * A phone's plan view turns 3D where the buildings are. Under the open sheet a province is framed flat; the reader who
 * then zoomed to building level saw the buildings from straight above with the 3D button on. Once the map has rested
 * 220 ms after the reader's own move (a move of the page's own that follows a newly opened subject does not count), at
 * the zoom where the focus buildings are drawn (the map budget's, 14 without one), a flat camera takes the 3D preset,
 * as the 3D button does; a tilt the reader's next gesture leaves nearly flat is finished after that gesture. Never
 * against the reader: a pitch set by hand (readerPitch) stands until another subject is opened or the 3D button is
 * pressed.
 */
const TILT_ZOOM = 14, FLAT_PITCH = 20;
function tiltWhenNear(e) {
  clearTimeout(state.tiltTimer);
  if (e?.originalEvent) state.readerMovedAt = Date.now();
  // A wheel zoom and a fling end on a move of the map's own, after the reader's hand has left: the reader's last touch
  // of the map (readerMoved) counts for 2.5 s.
  if (state.readerPitch || Date.now() - (state.readerMovedAt || 0) > 2500) return;
  state.tiltTimer = setTimeout(() => {
    const map = state.map;
    if (!map || state.readerPitch || !state.view3d || !mobilePortrait() || twoPoint() || map.isMoving()) return;
    if (map.getZoom() < (state.budget?.focusZoom || TILT_ZOOM)) return;
    // flat, or left nearly flat by a gesture that cut a camera move short; a park's own frame (twoPoint) is not touched
    if (map.getPitch() >= FLAT_PITCH) return;
    applyPreset(map, presetFor({view3d: true, mode: 'detail', twoPoint: false}), {animate: animate(), duration: 600});
    state.lastPreset = cameraPreset();
  }, 220);
}

function toggle3d() {
  state.view3d = !state.view3d;
  state.readerPitch = false;
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  renderLegend();
  updateSpatialLayers();
  if (state.map) {
    // A park being looked at is framed again (two-point in 3D, the same box flat in 2D); a province stays in plan until
    // the reader zooms to building level.
    if (!frameFocus() && (!state.view3d || state.map.getZoom() >= 13)) applyPreset(state.map, cameraPreset(), {animate: animate()});
    state.lastPreset = cameraPreset();
  }
  saveURL();
}

/* ---------- mobile sheet ---------- */
/**
 * How tall the phone sheet stands: 'peek' for a park or a province — the card's head alone, so the map keeps most of the
 * screen — 'half' for the overview (56 %) and 'full' when the reader opens it. styles.css reads #panel[data-sheet]; the
 * park camera frames again in the strip the sheet leaves (watchFreeBox).
 */
const restSheet = () => (state.panel.mode === 'overview' ? 'half' : 'peek');
function setSheet(next) {
  const panel = $('panel'), grip = $('sheet-grip');
  if (!grip || panel.dataset.sheet === next) return;
  const full = next === 'full', words = full ? 'ย่อแผ่นข้อมูล' : 'ขยายแผ่นข้อมูล';
  panel.dataset.sheet = next;
  grip.setAttribute('aria-expanded', String(full));
  grip.title = words;
  const label = grip.querySelector('.sr-only');
  if (label) label.textContent = words;
  if (!full) panel.scrollTop = 0;
}
const toggleSheet = () => setSheet($('panel').dataset.sheet === 'full' ? restSheet() : 'full');
/** A swipe on the sheet's bar: up opens the sheet whole, down brings it back to its resting height, down again closes it. */
function installSheetSwipe() {
  const bar = $('sheet-bar'), grip = $('sheet-grip');
  if (!bar || !grip) return;
  let startY = null, pointer = null, swipedAt = 0;
  bar.addEventListener('pointerdown', e => { if (!e.target.closest('#sheet-back, #close-mobile-panel')) { startY = e.clientY; pointer = e.pointerId; } });
  const end = e => {
    if (startY === null || e.pointerId !== pointer) return;
    const dy = e.clientY - startY;
    startY = null;
    if (Math.abs(dy) < 28) return; // a tap: the grip's own click
    swipedAt = Date.now();
    if (dy < 0) setSheet('full');
    else if ($('panel').dataset.sheet === 'full') setSheet(restSheet());
    else closeMobilePanel();
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', () => { startY = null; });
  // The click a browser sends after a swipe that ended on the grip is not a second command.
  grip.addEventListener('click', () => { if (Date.now() - swipedAt > 350) toggleSheet(); });
}
/**
 * Open the phone sheet. A park being looked at is framed again in the strip above it (`frame: false` when the caller
 * frames right after, so the camera moves once).
 */
function openMobilePanel({frame = true} = {}) {
  if (!mobilePortrait()) return;
  const wasOpen = $('panel').classList.contains('is-open');
  $('panel').classList.add('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'true');
  $('map-aha').hidden = true;
  if (frame && !wasOpen && state.loaded && twoPoint()) frameFocus();
}
function closeMobilePanel() {
  const wasOpen = $('panel').classList.contains('is-open');
  $('panel').classList.remove('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'false');
  if (mobilePortrait()) {
    $('mobile-panel').focus({preventScroll: true});
    if (state.panel.mode === 'overview') renderPanel();
    else if (wasOpen && state.loaded && state.panel.mode === 'area') { const a = areaById(state.panel.id); if (a) fitRecord(a); }
    // The park fills the larger map again.
    else if (wasOpen && state.loaded && twoPoint()) frameFocus();
    updateSpatialLayers();
  }
}

/* ---------- data loading ---------- */
function validFeatureCollection(value) {
  if (value?.type !== 'FeatureCollection' || !Array.isArray(value.features)) return false;
  const position = p => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
  const ring = r => Array.isArray(r) && r.length >= 4 && r.every(position);
  const polygon = p => Array.isArray(p) && p.length > 0 && p.every(ring);
  return value.features.every(f => {
    const g = f?.geometry, id = f?.id ?? f?.properties?.id;
    return f?.type === 'Feature' && (typeof id === 'string' || typeof id === 'number') && (g?.type === 'Polygon' ? polygon(g.coordinates) : g?.type === 'MultiPolygon' && g.coordinates.every(polygon));
  });
}

// citymeter-shell 0.7.1: right after a release a large file can take tens of seconds to arrive, so each data file may
// take at least 90 s before the page gives up on it; the launch card then reloads the page once.
const DATA_WAIT_MS = 90000;
async function fetchJSON(resource, {timeout = 20000} = {}) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), Math.max(timeout, DATA_WAIT_MS));
  try {
    const r = await fetch(resource, {signal: controller.signal, cache: 'no-cache'});
    if (!r.ok) { const e = new Error('โหลดข้อมูลไม่สำเร็จ'); e.status = r.status; throw e; }
    return await r.json();
  } catch (e) { e.resource = resource; e.phase = 'data'; throw e; }
  finally { clearTimeout(timer); }
}

/** Replace a select's options after its first (empty) one. */
function setOptions(id, items) {
  const s = $(id), keep = s.value;
  while (s.options.length > 1) s.remove(1);
  for (const [value, label] of items) { const o = document.createElement('option'); o.value = value; o.textContent = label; s.append(o); }
  s.value = [...s.options].some(o => o.value === keep) ? keep : '';
}

/**
 * Option labels carry the listing counts of the status on view (counted again when the status changes). A group, a
 * reason or a province without a listing of the reading shows its name alone: it is not covered yet, never “(0)”.
 */
function refreshOptionCounts() {
  const rows = filterRows(state.data.rows, {cohort: cohort()});
  const groups = new Map(), provinces = new Map(), reasons = new Map();
  for (const r of rows) {
    groups.set(r.groupId, (groups.get(r.groupId) || 0) + 1);
    provinces.set(r.province, (provinces.get(r.province) || 0) + 1);
    if (r.review) reasons.set(r.review.id, (reasons.get(r.review.id) || 0) + 1);
  }
  const withCount = (label, n) => (n ? `${label} (${num(n)})` : label);
  const collator = new Intl.Collator('th');
  setOptions('group', state.data.groups.map(g => [g.id, withCount(g.th, groups.get(g.id))]));
  setOptions('reason', state.data.reasons.map(x => [x.id, withCount(x.th, reasons.get(x.id))]));
  setOptions('province', [...provinceList()].sort((a, b) => collator.compare(a.th, b.th)).map(p => [p.code, withCount(p.th, provinces.get(p.code))]));
  $('category-items').innerHTML = state.data.groups.map(g => `<span>${cueMarkup(g.series)}${esc(g.th)}</span>`).join('');
  // The closed key shows the shapes themselves (symbols before words).
  $('category-cues').innerHTML = state.data.groups.map(g => cueMarkup(g.series)).join('');
}

function restoreFromURL() {
  const p = nav.read();
  if (COHORTS[p.get('cohort')]) $('cohort').value = p.get('cohort');
  refreshOptionCounts();
  for (const f of FIELDS) {
    if (f === 'cohort' || !p.has(f)) continue;
    const v = f === 'province' ? provinceCodeFrom(p.get(f)) : p.get(f);
    if (f === 'search' || [...($(f).options || [])].some(o => o.value === v)) $(f).value = v;
  }
  if (['areas', 'mix'].includes(p.get('view'))) state.view = p.get('view');
  state.t = p.get('t') && parseTime(p.get('t')) ? p.get('t') : '';
  const areas = p.get('areas') || '';
  state.autoFocus = areas === 'top';
  if (areas === 'all' || areas === 'top') state.focusAreaIds = [];
  else state.focusAreaIds = [...new Set(areas.split(','))].filter(id => areaById(id)).slice(0, 3);
  state.view3d = p.get('view3d') !== '0';
  if ($('province').value) { state.focusAreaIds = []; state.panel = {mode: 'area', id: $('province').value}; }
  const park = p.get('park') && rowById(p.get('park'));
  if (park) {
    // A listing opens whatever the status filter of the address: one the filter leaves out turns it back to every listing.
    if (cohort() !== 'all' && park.cohort !== cohort()) { $('cohort').value = DEFAULT_COHORT; refreshOptionCounts(); }
    state.panel = {mode: 'park', id: park.id};
  }
}

/** Browser back / forward (citymeter-shell): show the level the restored address names. */
function restoreFromHistory() {
  for (const f of FIELDS) $(f).value = f === 'cohort' ? DEFAULT_COHORT : '';
  Object.assign(state, {view: 'areas', focusAreaIds: [], autoFocus: false, panel: overviewPanel(), history: [], t: ''});
  restoreFromURL();
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  update({fit: true});
}

function wireEvents() {
  let timer;
  for (const f of FIELDS) $(f).addEventListener(f === 'search' ? 'input' : 'change', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.focusAreaIds = [];
      state.history = [];
      // A reason belongs to the listings that do not pass the count rule: the two filters never contradict each other.
      if (f === 'reason' && $('reason').value && cohort() === 'counted') $('cohort').value = DEFAULT_COHORT;
      if (f === 'cohort' && cohort() === 'counted') $('reason').value = '';
      if (f === 'cohort' || f === 'reason') refreshOptionCounts();
      state.panel = $('province').value ? {mode: 'area', id: $('province').value} : overviewPanel();
      update({fit: true});
    }, f === 'search' ? 450 : 0);
  });
  $('filters').addEventListener('reset', () => setTimeout(() => { $('cohort').value = DEFAULT_COHORT; refreshOptionCounts(); resetToOverview(); }, 0));
  $('panel-view').addEventListener('click', onPanelAction);
  $('filter-chips').addEventListener('click', onPanelAction);
  $('map-aha').addEventListener('click', onPanelAction);
  $('crumbs').addEventListener('click', onPanelAction);

  const tabs = [...document.querySelectorAll('[data-view]')];
  tabs.forEach((b, i) => {
    b.onclick = () => { state.view = b.dataset.view; drawChart(); saveURL(); };
    b.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[j].focus(); tabs[j].click();
    });
  });

  $('fit-map').onclick = () => { if (state.map) fitMap(); };
  // ทั้งประเทศ = the whole country with every province filled: no province, no focus (the default view).
  $('country-map').onclick = () => {
    $('province').value = '';
    state.autoFocus = false; state.focusAreaIds = [];
    state.panel = overviewPanel(); state.history = [];
    update({fit: true});
    announce('ทั้งประเทศ · ทุกจังหวัด');
  };
  $('toggle-3d').onclick = toggle3d;
  $('toggle-neighborhoods').onclick = () => { state.showAreas = !state.showAreas; $('toggle-neighborhoods').setAttribute('aria-pressed', String(state.showAreas)); updateSpatialLayers(); };
  $('mobile-panel').onclick = () => { $('panel').classList.contains('is-open') ? closeMobilePanel() : openMobilePanel(); };
  $('close-mobile-panel').onclick = closeMobilePanel;
  $('sheet-back').onclick = goBack;
  installSheetSwipe();
  document.querySelector('.skip').onclick = () => { openMobilePanel(); $('dataset-title').focus(); };
  $('toggle-insights').onclick = () => openInsights($('insight-content').hidden);
  if (typeof ResizeObserver === 'function') new ResizeObserver(syncBottomPanel).observe($('insights')); else window.addEventListener('resize', syncBottomPanel);
  $('open-table').onclick = () => { $('results').hidden = false; if (renderTable.stale) renderTable(); closeMobilePanel(); $('toggle-table').focus(); };
  $('toggle-table').onclick = () => { $('results').hidden = true; $('open-table').focus(); };
  $('prev-page').onclick = () => { state.page--; renderTable(); };
  $('next-page').onclick = () => { state.page++; renderTable(); };
  $('theme').onchange = applyTheme;
  const colorMedia = matchMedia('(prefers-color-scheme: dark)');
  const onColorChange = () => { if ($('theme').value === 'auto') applyTheme(); };
  if (colorMedia.addEventListener) colorMedia.addEventListener('change', onColorChange); else colorMedia.addListener(onColorChange);
  matchMedia('(max-width: 760px) and (orientation: portrait)').addEventListener?.('change', () => { if (!mobilePortrait()) $('panel').classList.remove('is-open'); renderPanel(); });
}

/**
 * A part of the data that did not load is said on the page (citymeter-shell, js/shell/launch.js `citymeter:partial`):
 * what is missing and what that does to the result on screen, with a reload that keeps the address. The words live
 * here, by file: [Thai name, Thai effect, English name, English effect].
 */
const PARTIAL = {
  'data/provinces.geojson': ['กรอบจังหวัด', 'แผนที่ไม่แสดงขอบและสีของจังหวัด ตัวเลขในแผงและตารางยังครบ', 'Province outlines', 'The map shows no province outlines or colours; the figures in the panel and the table are complete'],
  'basemap': ['แผนที่ฐาน', 'ถนน แหล่งน้ำ และอาคารพื้นหลังอาจไม่แสดง ข้อมูลในแผงและตารางยังใช้ได้', 'Basemap', 'Roads, water and background buildings may be missing; the panel and the table still work'],
  'trend': ['เด็กอายุ 0–14 ปีของพื้นที่', 'ไม่แสดงจำนวนเด็กอายุ 0–14 ปีรายเดือน ตัวเลขสวนในแผงยังครบ', 'Children aged 0–14 in the area', 'The monthly count of children aged 0–14 is not shown; the park figures in the panel are complete'],
};
function partial(key) {
  const words = PARTIAL[key];
  if (!words || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('citymeter:partial', {detail: {id: key, label: words[0], effect: words[1], labelEn: words[2], effectEn: words[3]}}));
}

async function init() {
  try {
    const [rowsJSON, provincesJSON] = await Promise.all([
      fetchJSON(`data/parks.json${RELEASE ? `?v=${RELEASE}` : ''}`, {timeout: 30000}),
      fetchJSON(`data/provinces.geojson${RELEASE ? `?v=${RELEASE}` : ''}`, {timeout: 30000}).catch(e => { partial('data/provinces.geojson'); console.warn('Province frames unavailable', e); return null; }),
    ]);
    if (!Array.isArray(rowsJSON?.provinces) || !rowsJSON.provinces.length) {
      const e = new Error('Invalid province list'); e.resource = 'data/parks.json'; e.phase = 'data-schema'; throw e;
    }
    setProvinces(rowsJSON.provinces);
    state.index = buildAreaIndex(rowsJSON.provinces);
    state.provincesGeo = validFeatureCollection(provincesJSON) ? provincesJSON : {type: 'FeatureCollection', features: []};
    attachFrames(state.index, state.provincesGeo);
    try { state.data = decodeDataset(rowsJSON, state.index); }
    catch (e) { e.resource = 'data/parks.json'; e.phase = 'data-schema'; throw e; }
    registerDataNames({index: state.index, data: state.data});
    if (state.data.dropped) console.warn('Rows outside the area index', state.data.dropped);
    state.rowById = new Map(state.data.rows.map(r => [r.id, r]));

    $('cohort').value = DEFAULT_COHORT;
    restoreFromURL();
    $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
    try { $('theme').value = localStorage.getItem(THEME_KEY) || 'auto'; } catch {}
    applyTheme();
    wireEvents();
    update();
    if (state.panel.mode !== 'overview') openMobilePanel();
    window.dispatchEvent(new CustomEvent('citymeter:ready'));
    startMap();
  } catch (e) {
    window.dispatchEvent(new CustomEvent('citymeter:load-error', {detail: {message: 'โหลดข้อมูลสวนสาธารณะไม่สำเร็จ กรุณาลองอีกครั้ง', resource: e.resource, status: e.status, phase: e.phase || 'startup', diagnostic: e.message}}));
    console.error(e);
  }
}

// Developer hook for live tuning in a browser console (not an API; may change without notice).
window.__citymeter = {state, get map() { return state.map; }, update, fitMap, updateSpatialLayers, applyPreset: (name, opts) => state.map && applyPreset(state.map, name, opts), fitPitched: (b, opts) => state.map && fitPitched(state.map, b, opts), cameraPadding, visibleBox, focusTarget: () => focusTarget(), focusShape: () => focusShape(), frameFocus, selectPark, selectArea, setCohort, buildMapStyle};

init();
