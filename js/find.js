/**
 * CityMETER · Park — the names a reader of this page may type (js/shell/finder.js lists them and opens what they name).
 * A park by its name or by the name people use; a group of parks; the agency that keeps them.
 */
import {provinces, setProvinces, decodeDataset} from './model.js';
import {buildAreaIndex} from './areas.js';

export const SEARCH_KINDS = Object.freeze([{id: 'group', auto: true}, {id: 'park'}]);
export const SEARCH_HEADS = Object.freeze([['สวนสาธารณะ', 'สวน'], 'สวนหย่อม', 'อุทยาน', 'park', 'the']);
export const SEARCH_HINT = 'ลองชื่อสวน ประเภทสวน หน่วยงาน หรือพื้นที่';

export function* searchEntries({data}) {
  const byCode = new Map(provinces().map(p => [p.code, p])), places = new Map();
  for (const g of data.groups) yield {id: g.id, kind: 'group', name: g.th, nameEn: g.en, aka: [g.short]};
  for (const r of data.rows) {
    const key = `${r.province}|${r.district || ''}`;
    if (!places.has(key)) { const p = byCode.get(r.province); places.set(key, [r.district, r.districtEn, p?.th, p?.en]); }
    yield {id: r.id, kind: 'park', name: r.name, nameEn: r.nameEn || undefined, aka: r.aliases?.length ? r.aliases : undefined, within: places.get(key), province: r.province || '', weight: r.sqm || 0, row: r};
  }
}

export function searchNote(entry, {data}) {
  if (entry.kind === 'group') return 'ประเภทสวน';
  const r = entry.row;
  return [data.groups[r.group]?.short, r.district, provinces().find(p => p.code === r.province)?.th].filter(Boolean).join(' · ');
}

/** The address a name opens, in the shared grammar (js/shell/url.js). */
export const searchAddress = entry => (entry.kind === 'group' ? `f.group=${encodeURIComponent(entry.id)}` : `e=park:${encodeURIComponent(entry.id)}`);

/** The files the names come from, and how they are read, for the pictures and titles of shared links. */
export const SEARCH_FILES = Object.freeze({rows: 'data/parks.json'});
export function searchContext({rows}) { setProvinces(rows.provinces); const index = buildAreaIndex(rows.provinces); return {data: decodeDataset(rows, index), index}; }
