/**
 * Chart models — every chart describes scopeRows (the filters before any province selection) over the same membership
 * as the map (the province the row's source declares) and the same measure (listings of the status on view, as an area
 * total adds them: a listing the master marks as a part, a possible part or project, a second listing or a place that
 * is not a park is never in a total). Ranking and top-N trimming happen only after every province has been summarised.
 */
import {rankAreas} from './profile-model.js';

export function buildChartModel(rows, index, groups, {limit = 20} = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const ranking = rankAreas(list, index).filter(a => a.value > 0);
  return {metric: 'count', areas: ranking.slice(0, limit), totalAreas: ranking.length, values: ranking.map(a => a.value), groups,
    totalRows: ranking.reduce((n, a) => n + a.value, 0), listed: list.length};
}

/**
 * Province × group matrix of the measure (equal cells; a cell adds what the province's total adds). A cell without a
 * listing is empty — the register does not cover that group there yet — never a measured 0.
 */
export function areaMatrix(model, {areaLimit = 12} = {}) {
  const areas = model.areas.slice(0, areaLimit);
  const groups = model.groups;
  const cells = areas.flatMap(a => {
    const values = new Array(groups.length).fill(0);
    for (const r of a.rows) if (r.total) values[r.group]++;
    return groups.map(g => ({areaId: a.id, areaName: a.name, groupId: g.id, group: g.index, groupName: g.th, value: values[g.index], total: a.value}));
  });
  return {areas, groups, cells, max: Math.max(0, ...cells.map(c => c.value))};
}
