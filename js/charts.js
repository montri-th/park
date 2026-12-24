/**
 * Comparison charts rendered as plain HTML — no chart vendor.
 *
 * Two views share the committed selection (scopeRows), the map's membership and the map's measure:
 *  - areas (URL view key `areas`): records per จังหวัด, bars in the map's colour (the same 41-sample rank ramp over the
 *    same provinces, js/scales.js#buildCountRamp)
 *  - mix: province × group, a numeric table with equal cells (its own 41-sample ramp over the cells); a cell without a
 *    record is empty, never 0
 * Province marks emit {type:'area', id}.
 */
import {buildChartModel, areaMatrix} from './chart-model.js';
import {buildCountRamp, classify, rampLegendHTML} from './scales.js';
import {cueMarkup} from './cues.js';

const NUMBER = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = n => NUMBER.format(n);

function empty(element, message) {
  element.innerHTML = `<div class="chart-empty"><p>${esc(message)}</p></div>`;
}

function areas(element, model, select, selectedId, unit) {
  // Every province of the reading, not only the 20 drawn: the same ramp as the map's layer.
  const ramp = buildCountRamp(model.values, {unit: unit.one});
  const max = Math.max(1, ...model.areas.map(a => a.value));
  const rows = model.areas.map((a, i) => {
    const cls = classify(a.value, ramp);
    const pressed = a.id === selectedId;
    return `<li><button type="button" class="bar-row${pressed ? ' is-selected' : ''}" data-area="${esc(a.id)}" aria-pressed="${pressed}"
      aria-label="อันดับ ${i + 1} ${esc(a.name)}: ${num(a.value)} ${esc(unit.one)} กดเพื่อดูจังหวัดนี้">
      <span class="bar-rank data-number" aria-hidden="true">${i + 1}</span>
      <span class="bar-label">${esc(a.name)}</span>
      <span class="bar-track" aria-hidden="true"><span class="bar-fill" style="width:${Math.max(2, Math.round((a.value / max) * 100))}%;background:${cls.fill}"></span></span>
      <span class="bar-value" aria-hidden="true"><b class="data-number">${num(a.value)}</b><small>${esc(unit.one)}</small></span>
    </button></li>`;
  }).join('');
  element.innerHTML = `<p class="chart-caption">${esc(unit.subject)}ต่อจังหวัด · ${num(model.areas.length)} จาก ${num(model.totalAreas)} จังหวัด · สีเดียวกับแผนที่</p><ol class="chart-bars">${rows}</ol>`;
  element.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => select({type: 'area', id: b.dataset.area})));
}

function matrix(element, model, select, selectedId, unit) {
  const m = areaMatrix(model, {areaLimit: 12});
  const ramp = buildCountRamp(m.cells.map(c => c.value), {unit: unit.one});
  const head = m.groups.map(g => `<th scope="col" title="${esc(g.th)}"><span class="matrix-col">${cueMarkup(g.series)}<span>${esc(g.short || g.th)}</span></span></th>`).join('');
  const body = m.areas.map(a => {
    const pressed = a.id === selectedId;
    const cells = m.groups.map(g => {
      const cell = m.cells.find(c => c.areaId === a.id && c.group === g.index);
      // A cell without a record is not covered yet (no_data ground and a dash), never a measured 0.
      const cls = cell.value > 0 ? classify(cell.value, ramp) : classify(null, ramp, 'no_data');
      const style = cls.state === 'no_data' ? 'background:var(--data-no-data);color:var(--text-secondary)' : `background:${cls.fill};color:${cls.ink}`;
      const shown = cell.value > 0 ? num(cell.value) : '—';
      const said = cell.value > 0 ? `${num(cell.value)} ${unit.one}` : 'ยังไม่มีในทะเบียน';
      return `<td><button type="button" class="matrix-cell is-${cls.state}" data-area="${esc(a.id)}" style="${style}"
        aria-label="${esc(a.name)} × ${esc(g.th)}: ${esc(said)} กดเพื่อดูจังหวัดนี้" title="${esc(a.name)} × ${esc(g.th)} — ${cell.value > 0 ? `${num(cell.value)} จาก ${num(cell.total)} ${esc(unit.one)}` : esc(said)}"><span class="data-number${cls.plate ? ' on-plate' : ''}">${shown}</span></button></td>`;
    }).join('');
    return `<tr${pressed ? ' class="is-selected"' : ''}><th scope="row"><button type="button" class="matrix-row" data-area="${esc(a.id)}" aria-pressed="${pressed}">${esc(a.name)}<small class="data-number">${num(a.value)}</small></button></th>${cells}</tr>`;
  }).join('');
  const columns = `<colgroup><col class="matrix-head-col">${m.groups.map(() => '<col class="matrix-cell-col">').join('')}</colgroup>`;
  element.innerHTML = `<p class="chart-caption">${num(m.areas.length)} จังหวัดที่มี${esc(unit.subject)}มากที่สุด × ${num(m.groups.length)} ประเภท · ตัวเลข = ${esc(unit.one)}</p>
    <div class="matrix-scroll"><table class="matrix" style="--matrix-columns:${m.groups.length}">${columns}<thead><tr><th scope="col" class="matrix-corner">จังหวัด · ${esc(unit.one)}</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
    <p class="chart-legend"><span class="legend-title">${esc(unit.one)}ในช่อง · สีเข้ม = มาก</span>${rampLegendHTML(ramp)}<span class="legend-step">— = ยังไม่มีในทะเบียน</span></p>`;
  element.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => select({type: 'area', id: b.dataset.area})));
}

/** Render one view into #elementId. Returns an idempotent disposer. */
export function renderInsightChart({elementId, view = 'areas', rows = [], index, groups, theme, selectedAreaId = '', unit} = {}, onSelect = () => {}) {
  const element = document.getElementById(elementId);
  if (!element) return () => {};
  const select = typeof onSelect === 'function' ? onSelect : () => {};
  element.replaceChildren();
  if (theme) element.dataset.chartTheme = theme;
  const labels = {areas: `จังหวัดเรียงตาม${unit.subject}`, mix: 'ประเภทสวนในแต่ละจังหวัด'};
  element.setAttribute('aria-label', labels[view] || labels.areas);
  if (!Array.isArray(rows) || !rows.length) { empty(element, 'ไม่พบรายการตามตัวกรอง'); return () => element.replaceChildren(); }
  try {
    const model = buildChartModel(rows, index, groups);
    if (!model.areas.length) { empty(element, 'ไม่มีจังหวัดในตัวกรองนี้'); return () => element.replaceChildren(); }
    if (view === 'mix') matrix(element, model, select, selectedAreaId, unit);
    else areas(element, model, select, selectedAreaId, unit);
  } catch (error) {
    console.error('CityMETER chart could not render:', error);
    empty(element, 'แสดงกราฟไม่ได้ · ดูในตารางแทน');
  }
  return () => element.replaceChildren();
}
