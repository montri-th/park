/**
 * Park · page language (citymeter-shell, js/shell/i18n.js). js/app.js imports this module first, so an English page is
 * translated before anything renders. The words are in js/lang-en.js. Names come from the data's own English and are
 * never translated here: provinces from the frames (data/parks.json `provinces`), the park groups and the words for
 * reasons, roles, access, status and point kinds from the data's own English (scripts/dataset.json). A park's name
 * stays as its source writes it — the English name a source gives stands on its own labelled line — and so do the
 * districts, the agencies and a parent's name, which the sources give in Thai only (keepThai).
 */
import {LANG, registerDictionary, registerNames, keepThai, startTranslation} from './shell/i18n.js';
import PARK_EN from './lang-en.js';

const THAI = /[ก-ฺเ-๎]/;

if (LANG === 'en') {
  registerDictionary(PARK_EN);
  startTranslation();
  // The English is a draft until reviewed: the help dialog says so.
  const note = () => {
    const intro = document.querySelector('.usage-dialog .help-intro');
    if (!intro || document.getElementById('draft-english-note')) return;
    const p = document.createElement('p');
    p.id = 'draft-english-note';
    p.className = 'help-intro';
    p.textContent = 'English is a draft translation from the Thai. Park, district and agency names stay as their sources write them, and the product statement is in Thai.';
    intro.after(p);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', note, {once: true}); else note();
}

/**
 * The English the data carries, for the dictionaries: {labels, pairs, keep}. Pure.
 *   labels — the data's own words with their English (groups, reasons, roles, access, status, point kinds);
 *   pairs  — province names (alone and with “จังหวัด”);
 *   keep   — names that stay Thai: parks, parents named in words, the district and agency labels of the sources.
 * index = js/areas.js buildAreaIndex, data = js/model.js decodeDataset.
 */
export function dataNames({index, data} = {}) {
  const labels = {};
  for (const g of data?.groups || []) {
    if (g.th && g.en) labels[g.th] = g.en;
    if (g.short && g.shortEn) labels[g.short] = g.shortEn;
  }
  for (const list of [data?.reasons, data?.access, data?.operating, data?.roles, data?.meta?.pointKinds]) for (const x of list || []) if (x.th && x.en) labels[x.th] = x.en;
  const pairs = [];
  for (const p of index?.provinces || []) if (p.nameEn) pairs.push([p.name, p.nameEn], [`จังหวัด${p.name}`, p.nameEn]);
  const bangkok = (index?.provinces || []).find(p => p.id === 'BKK')?.nameEn;
  if (bangkok) pairs.push(['กรุงเทพฯ', bangkok], ['กรุงเทพ', bangkok]);
  const keep = new Set();
  for (const r of data?.rows || []) {
    if (r.name) keep.add(r.name);
    // The district as js/panel.js writes it, with its word.
    if (r.district) keep.add(`${r.province === 'BKK' ? 'เขต' : 'อำเภอ'}${r.district}`);
    if (r.agency) keep.add(r.agency);
    if (r.parentName) keep.add(r.parentName);
  }
  return {labels, pairs, keep: [...keep].filter(x => typeof x === 'string' && THAI.test(x))};
}

/** Register the English the data carries. */
export function registerDataNames({index, data}) {
  if (LANG !== 'en') return;
  const names = dataNames({index, data});
  registerDictionary({exact: names.labels});
  registerNames(names.pairs);
  keepThai(names.keep);
}
