/**
 * Breadcrumb — ประเทศไทย › จังหวัด › เขต/อำเภอ › แขวง/ตำบล — the CityMETER production hierarchy down to the level this
 * product opens, through the shared shell (js/shell/breadcrumb.js, citymeter-shell). A province crumb links /v3/citymeter/{province};
 * production carries no park dataset yet (`d` in the address is this repository's proposal), so the links carry no
 * `d`. A park is the panel heading, never a crumb.
 */
import {provinceByCode} from './model.js';
import {buildBreadcrumb as shellBreadcrumb, renderBreadcrumb, breadcrumbText, deepestHref} from './shell/breadcrumb.js';
import {levelWord} from './shell/subareas.js';

/** Production carries no dataset of this kind yet: crumbs link the place alone (no `?d=`). */
export const PRODUCTION_DATASET = '';
/** This page's own dataset key in its address (`d=`), a proposal until the dataset registry declares one. */
export const DATASET = 'park';

/**
 * Pure model. province = production code or ''; `district` and `sub` the open district and subdistrict ({code, name,
 * province} of js/shell/subareas.js, or null): a crumb each, under the province.
 */
export const buildBreadcrumb = (sel = {}) => shellBreadcrumb({
  province: sel.district?.province || sel.province || '',
  area: sel.district ? {id: sel.district.code, name: sel.district.name, province: sel.district.province} : null,
  sub: sel.sub ? {id: sel.sub.code, name: sel.sub.name, province: sel.sub.province} : null,
}, {dataset: PRODUCTION_DATASET, provinceByCode, areaWord: p => levelWord('D', p), subWord: p => levelWord('S', p)});
export {renderBreadcrumb, breadcrumbText};

/** Production link of the deepest administrative crumb (for “ดูใน CityMETER”). */
export const productionHref = crumbs => deepestHref(crumbs, PRODUCTION_DATASET);
