/**
 * Reading-panel view models. Pure: no DOM, no map.
 *
 * Every profile reads `scopeRows` (the filters before any province selection) so ranks and comparisons keep the whole
 * selection as reference. A row is one listing of the research master (02_PARKS); the measure is listings of the status
 * on view (by default every listing). Two numbers never mix: `listed` is every listing of a selection, `count` what an
 * area total adds — a listing the master marks as a part of another park, a possible part or project, a second listing
 * or a place that is not a park is listed and never added (js/model.js `row.total`). A point keeps its kind (the
 * reference point the master selected, or a position not verified); membership is the province the source declares.
 */
import {mixOf, reasonMixOf, hasPoint, verifiedPoint, valueOf, summarize} from './model.js';
import {summarizeAreas, byCount, levelWords} from './areas.js';

const COLLATOR = new Intl.Collator('th');
/**
 * Lists: listings that pass the count rule first, then listings with the point the master selected, then with any
 * point, then group and name — deterministic.
 */
export const listOrder = (a, b) => (a.cohort === 'counted' ? 0 : 1) - (b.cohort === 'counted' ? 0 : 1) ||
  (verifiedPoint(a) ? 0 : 1) - (verifiedPoint(b) ? 0 : 1) || (hasPoint(a) ? 0 : 1) - (hasPoint(b) ? 0 : 1) ||
  a.group - b.group || COLLATOR.compare(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * The rows of a list in order, each part or second listing right under the listing the master ties it to (by record id)
 * when that listing is in the same list; otherwise it keeps its own place. Pure; returns a new array.
 */
export function orderRows(rows) {
  const sorted = [...rows].sort(listOrder);
  const present = new Set(sorted.map(r => r.id));
  const under = new Map();
  for (const r of sorted) if (r.related && present.has(r.related.id)) { if (!under.has(r.related.id)) under.set(r.related.id, []); under.get(r.related.id).push(r); }
  if (!under.size) return sorted;
  const out = [];
  for (const r of sorted) {
    if (r.related && present.has(r.related.id)) continue;
    out.push(r, ...(under.get(r.id) || []));
  }
  return out;
}

/** Provinces of a selection ranked by the area total (ties: name). */
export function rankAreas(rows, index) {
  return summarizeAreas(rows, index).map(a => ({...a, value: valueOf(a)})).sort(byCount);
}

/**
 * The country overview of a selection: the two numbers of the headline (`listed`, `counted`), what the area totals add
 * up to (`count`) and what is listed beside them (`extra`), the provinces ranked by their total, the groups, the
 * reasons, the points by kind.
 */
export function buildOverview(scopeRows, index, {groups = [], reasons = []} = {}) {
  const s = summarize(scopeRows);
  return {ranking: rankAreas(scopeRows, index), mix: mixOf(scopeRows, groups), reasons: reasonMixOf(scopeRows, reasons),
    listed: s.listed, count: s.count, extra: s.extra, counted: s.counted, review: s.review,
    points: s.points, verified: s.verified, reference: s.reference, official: s.official, unverified: s.unverified, provinces: s.provinces};
}

/**
 * EVID-05 state of a selection: the master is a research register, not a census, so a province without a listing of the
 * reading is not covered yet — `no_data`, never a measured zero.
 */
const selectionState = listed => (listed ? 'measured' : 'no_data');

/**
 * A province: its listings of the reading (`listed`), its area total (`count`, `value`) with its rank and share among
 * the provinces of the selection, how many pass the count rule, and what the other status holds there (`elsewhere`,
 * when the reading is narrowed to one status).
 */
export function buildAreaProfile(scopeRows, areaId, index, groups, {reasons = [], otherRows = []} = {}) {
  const area = index.byId.get(areaId);
  if (!area) return null;
  const ranking = rankAreas(scopeRows, index);
  const mine = scopeRows.filter(r => r.area === areaId);
  const s = summarize(mine), scope = summarize(scopeRows);
  const pos = ranking.findIndex(a => a.id === areaId);
  return {
    area, words: levelWords(), metric: 'count', value: s.count, count: s.count, listed: s.listed, extra: s.extra,
    counted: s.counted, review: s.review,
    coverageState: selectionState(s.listed), scopeCount: scope.count, scopeListed: scope.listed,
    rank: pos >= 0 && s.count > 0 ? pos + 1 : null, rankOf: ranking.filter(a => a.value > 0).length,
    share: scope.count ? (s.count / scope.count) * 100 : null,
    points: s.points, verified: s.verified, reference: s.reference, official: s.official, unverified: s.unverified, ...mixOf(mine, groups), reasons: reasonMixOf(mine, reasons),
    elsewhere: otherRows.filter(r => r.area === areaId).length,
    rows: orderRows(mine),
  };
}

/**
 * A listing's detail: the row with its group, the listing the master ties it to (`row.related`, by record id) and the
 * listings tied to it (`parts`: parts and second listings of this one, whatever the filters).
 */
export function buildParkDetail(row, {scopeRows, index, groups, allRows = scopeRows}) {
  if (!row) return null;
  const area = row.area ? index.byId.get(row.area) || null : null;
  const sameArea = scopeRows.filter(r => r.area === row.area && r.id !== row.id);
  return {row, area, words: levelWords(), group: groups[row.group], sameArea: {count: sameArea.length},
    parts: allRows.filter(r => r.related === row).sort(listOrder)};
}
