/**
 * First finding: where the listings of the reading are — the province that holds the most of them, and its share.
 *
 * Measure: listings per province (LDS `count`) of the status on view, as an area total adds them: a listing the master
 * marks as a part of another park, a possible part or project, a second listing or a place that is not a park is never
 * in a total (js/areas.js). By default the reading is every listing of the research register, so the finding reads “how
 * many of the listings are here”, never a share of every park of the country: the master is a research register, not a
 * census, and the denominator on screen is the selection's own total. The panel's headline gives the two numbers of the
 * register beside it (listings · listings that pass the count rule).
 *
 * One frame: the finding shows the province with the most listings (`limit` 1 — a province is already a wide area, so
 * the focus is one province, a scene the camera can frame) and its share of the selection — numerator and denominator
 * stated. The focus is never every province that holds a listing (with one province alone the finding is its count, not
 * a share of itself: `single`). The next province(s) by the measure are the second finding (`next`, every province tied
 * at that value).
 *
 * Ties: the focus never cuts through a tie. When the province after the last one shown holds the same value, only the
 * provinces strictly above that value are shown. With none — the leading provinces hold the same value — the finding
 * says the listings are spread (`spread`), not concentrated.
 *
 * Snapshot values in the handoff JSON are regression fixtures, never UI constants.
 */
import {summarizeAreas, byCount} from './areas.js';

export function summarizeAreaInsight(rows = [], index, {limit = 1} = {}) {
  const selected = Array.isArray(rows) ? rows : [];
  const ranked = summarizeAreas(selected, index).map(a => ({...a, value: a.count})).filter(a => a.value > 0).sort(byCount);
  const single = ranked.length === 1;
  const cap = Math.min(limit, Math.max(1, ranked.length - 1));
  let areas = single ? [] : ranked.slice(0, cap);
  const cut = ranked[cap];
  if (!single && cut && areas.length && areas.at(-1).value === cut.value) areas = areas.filter(a => a.value > cut.value);
  const spread = !single && !areas.length && ranked.length ? {areas: ranked.filter(a => a.value === ranked[0].value).length, value: ranked[0].value} : null;
  const ids = new Set(areas.map(a => a.id));
  const value = areas.reduce((s, a) => s + a.value, 0);
  // The denominator is what the area totals add up to (never the listings shown beside them).
  const total = selected.reduce((n, r) => n + (r.total ? 1 : 0), 0);
  const rest = ranked.filter(a => !ids.has(a.id));
  const nextTop = areas.length ? rest.filter(a => a.value === rest[0]?.value) : [];
  return {
    mode: 'count', metric: 'count', areas, areaIds: areas.map(a => a.id), value, count: value, total, spread,
    single: single ? {id: ranked[0].id, name: ranked[0].name, value: ranked[0].value} : null,
    share: total ? (value / total) * 100 : 0,
    totalRows: total, listed: selected.length, areaCount: ranked.length, rankedIds: ranked.map(a => a.id),
    next: nextTop.length ? {id: nextTop[0].id, name: nextTop[0].name, value: nextTop[0].value, tied: nextTop.map(a => ({id: a.id, name: a.name}))} : null,
  };
}

/** Rows inside a set of province codes (membership = the province the row's source declares). */
export function filterAreaRows(rows, areaIdsSet) {
  if (!(areaIdsSet instanceof Set) || !areaIdsSet.size) return [];
  return (Array.isArray(rows) ? rows : []).filter(r => areaIdsSet.has(r.area));
}
