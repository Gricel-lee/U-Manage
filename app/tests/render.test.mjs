import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { installFakeDom } from './fake-dom.mjs';
import { readSpreadsheet } from '../src/load.js';
import { parseSheet } from '../src/parse.js';
import { DIMENSIONS } from '../src/taxonomy.js';

const dom = installFakeDom();
const { renderCompare, renderIssues, renderMap, renderReference, renderSidebar } = await import('../src/render.js');

function load(rows) {
  const parsed = parseSheet(rows);
  return { ...parsed, fileName: 'test.xlsx', hueOf: () => 200 };
}
const bundled = (() => {
  const sheet = readSpreadsheet(readFileSync(new URL('../data/tactics.xlsx', import.meta.url)), 'tactics.xlsx');
  return load(sheet.rows);
})();
const HEADER = ['ID', 'Description', ...DIMENSIONS.map((d) => d.name)];
const row = (id, over = {}) => [id, `desc ${id}`, ...DIMENSIONS.map((d) => over[d.name] ?? `${d.categories[0].name}::ev ${id}`)];

const noObjectText = (el) => assert.ok(!el.textContent.includes('[object'), 'an element was rendered as text');

test('compare view renders one cell per selected tactic and dimension', () => {
  const tactics = bundled.tactics.filter((t) => ['2025LiuTAAS', '2024LangfordTAAS'].includes(t.id));
  const view = dom.container();
  renderCompare(view, bundled, tactics, { showEvidence: true, dimSame: false });
  assert.equal(view.byClass('cell').length, tactics.length * DIMENSIONS.length);
  assert.equal(view.byClass('dim-name').length, DIMENSIONS.length);
  assert.ok(view.byClass('evidence').length > 0);
  noObjectText(view);
});

test('compare view marks identical rows and cells with problems', () => {
  const data = load([HEADER, row('A'), row('A', { Memory: 'High::x' }), row('B', { Overhead: 'Low' })]);
  const view = dom.container();
  renderCompare(view, data, data.tactics, { showEvidence: false, dimSame: true });
  const sameRows = view.byClass('same').length;
  assert.equal(sameRows, DIMENSIONS.length - 1); // only Memory differs (Overhead "Low" is still recognised)
  assert.equal(view.byClass('has-issue').length, 1);
  assert.ok(view.byClass('evidence-dot').length > 0);
  assert.equal(view.byClass('dim-same').length, 1);
});

test('compare view shows "?" for unclassified and missing-column cells', () => {
  const header = HEADER.filter((h) => h !== 'Memory');
  const data = load([header, row('A', { Overhead: '?' }).filter((_, i) => HEADER[i] !== 'Memory')]);
  const view = dom.container();
  renderCompare(view, data, data.tactics, { showEvidence: false, dimSame: false });
  assert.equal(view.byClass('chip-undef').length, 2);
  assert.equal(view.byClass('has-issue').length, 1);
});

test('classification framework map counts tactics per category', () => {
  const data = load([HEADER, row('A'), row('B', { Purpose: 'Analysis; Mitigation::x' }), row('C', { Purpose: '?' })]);
  const view = dom.container();
  renderMap(view, data, data.tactics);
  const purposeRow = view.byClass('map-row')[0];
  const counts = purposeRow.byClass('map-cat').map((c) => [c.byClass('cat-name')[0].textContent, c.byClass('count')[0].textContent]);
  assert.deepEqual(counts, [['Identification', '1'], ['Representation', '0'], ['Analysis', '1'], ['Mitigation', '1'], ['?', '1']]);
  noObjectText(view);
});

test('reference view lists every dimension and category', () => {
  const view = dom.container();
  renderReference(view, () => {});
  assert.equal(view.byClass('ref-dim').length, DIMENSIONS.length);
  assert.equal(view.findAll((e) => e.tagName === 'DD').length, DIMENSIONS.reduce((n, d) => n + d.categories.length, 0));
  noObjectText(view);
});

test('problems box groups problems and can show all of them', () => {
  const rows = [HEADER];
  for (let i = 0; i < 12; i++) rows.push(row(`A${i}`, { Overhead: 'cheap' }));
  const data = load(rows);
  const box = dom.container();
  renderIssues(box, data);
  assert.match(box.textContent, /12 problems found in test\.xlsx/);
  const list = box.findAll((e) => e.tagName === 'UL')[0];
  assert.equal(list.childNodes.length, 8);
  box.findAll((e) => e.tagName === 'BUTTON')[0].dispatch('click');
  assert.equal(list.childNodes.length, 12);

  const ok = dom.container();
  renderIssues(ok, { issues: [], ignoredColumns: [], fileName: 'x' });
  assert.equal(ok.childNodes.length, 0);

  const failed = dom.container();
  renderIssues(failed, { issues: [], ignoredColumns: [], fileName: 'x.xlsx', loadError: 'broken' });
  assert.match(failed.textContent, /Could not load x\.xlsx/);
});

test('sidebar lists IDs, filters them and reports selection changes', () => {
  const calls = [];
  const actions = {
    toggleId: (...a) => calls.push(['id', ...a]),
    toggleTactic: (...a) => calls.push(['tactic', ...a]),
    toggleExpanded: (...a) => calls.push(['expand', ...a]),
  };
  const state = { dataset: bundled, selected: new Set(['2025LiuTAAS#1']), expanded: new Set(['2025LiuTAAS']), filter: '' };
  const side = dom.container();
  renderSidebar(side, state, actions);
  assert.equal(side.byClass('id-item').length, bundled.ids.length);
  assert.match(side.textContent, /1 of 48 tactics selected/);
  assert.equal(side.byClass('tactic-list').length, 1);

  const firstId = side.byClass('id-item')[0].findAll((e) => e.tagName === 'INPUT')[0];
  firstId.checked = true;
  firstId.dispatch('change');
  assert.deepEqual(calls[0], ['id', bundled.ids[0], true]);

  renderSidebar(side, { ...state, filter: 'langford' }, actions);
  assert.equal(side.byClass('id-item').length, 1);
  renderSidebar(side, { ...state, filter: 'no such thing' }, actions);
  assert.match(side.textContent, /No uncertainty tactics match/);
});

test('spreadsheet text is never interpreted as markup', () => {
  const data = load([HEADER, row('<img src=x onerror=alert(1)>', { Overhead: 'Low::<script>alert(1)</script>' })]);
  const view = dom.container();
  renderCompare(view, data, data.tactics, { showEvidence: true, dimSame: false });
  assert.equal(view.findAll((e) => ['SCRIPT', 'IMG'].includes(e.tagName)).length, 0);
  assert.match(view.textContent, /<script>alert\(1\)<\/script>/);
});
