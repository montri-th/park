/**
 * Breadcrumb — ประเทศไทย › จังหวัด — the CityMETER production hierarchy down to the level this product opens, through
 * the shared shell (js/shell/breadcrumb.js, citymeter-shell). A province crumb links /v3/citymeter/{province};
 * production carries no park dataset yet (`d` in the address is this repository's proposal), so the links carry no
 * `d`. A park is the panel heading, never a crumb.
 */
import {provinceByCode} from './model.js';
import {buildBreadcrumb as shellBreadcrumb, renderBreadcrumb, breadcrumbText, deepestHref} from './shell/breadcrumb.js';

/** Production carries no dataset of this kind yet: crumbs link the place alone (no `?d=`). */
export const PRODUCTION_DATASET = '';
/** This page's own dataset key in its address (`d=`), a proposal until the dataset registry declares one. */
export const DATASET = 'park';

/** Pure model. province = production code or ''. */
export const buildBreadcrumb = (sel = {}) => shellBreadcrumb({province: sel.province || ''}, {dataset: PRODUCTION_DATASET, provinceByCode});
export {renderBreadcrumb, breadcrumbText};

/** Production link of the deepest administrative crumb (for “ดูใน CityMETER”). */
export const productionHref = crumbs => deepestHref(crumbs, PRODUCTION_DATASET);
