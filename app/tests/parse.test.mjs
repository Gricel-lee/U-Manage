import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareDimensions, distribution, parseCell, parseSheet, tacticLabel } from '../src/parse.js';
import { DIMENSIONS, dimensionByName } from '../src/taxonomy.js';

const purpose = dimensionByName('Purpose');
const overhead = dimensionByName('Overhead');
const lifecycle = dimensionByName('Lifecycle');

const HEADER = ['ID', 'Description', ...DIMENSIONS.map((d) => d.name)];
// A valid row where every dimension uses its first category.
const validRow = (id, overrides = {}) => [
  id,
  'A tactic',
  ...DIMENSIONS.map((d) => overrides[d.name] ?? `${d.categories[0].name}::evidence`),
];

test('parseCell reads "Category::evidence"', () => {
  const cell = parseCell(overhead, 'Medium::Kalman filter every cycle');
  assert.deepEqual(cell.categories, ['Medium']);
  assert.equal(cell.evidence, 'Kalman filter every cycle');
  assert.equal(cell.defined, true);
  assert.equal(cell.issue, undefined);
});

test('parseCell accepts empty evidence and keeps "::" inside the evidence', () => {
  assert.equal(parseCell(overhead, 'Low::').evidence, '');
  assert.equal(parseCell(overhead, 'Low:: a::b ').evidence, 'a::b');
});

test('parseCell matches categories case-insensitively and returns the canonical name', () => {
  assert.deepEqual(parseCell(lifecycle, '  runtime: proactive ::x').categories, ['Runtime: Proactive']);
});

test('parseCell treats "?" and "?::evidence" as not classified, without a problem', () => {
  for (const value of ['?', '?::not reported']) {
    const cell = parseCell(overhead, value);
    assert.equal(cell.defined, false);
    assert.equal(cell.issue, undefined);
  }
  assert.equal(parseCell(overhead, '?::not reported').evidence, 'not reported');
});

test('parseCell reports a missing "::" but still recognises a valid category', () => {
  const cell = parseCell(overhead, 'Low');
  assert.equal(cell.issue.type, 'separator');
  assert.deepEqual(cell.categories, ['Low']);
  assert.match(cell.issue.message, /Low::/);
});

test('parseCell reports a missing "::" and shows "?" when the text is not a category', () => {
  const cell = parseCell(overhead, 'Low: cheap to run');
  assert.equal(cell.issue.type, 'separator');
  assert.equal(cell.defined, false);
});

test('parseCell reports unknown categories and lists the allowed ones', () => {
  const cell = parseCell(overhead, 'Low/Medium::range');
  assert.equal(cell.issue.type, 'category');
  assert.equal(cell.defined, false);
  assert.match(cell.issue.message, /"Low", "Medium", "High"/);
});

test('parseCell reports empty cells and an empty category', () => {
  assert.equal(parseCell(overhead, '').issue.type, 'empty');
  assert.equal(parseCell(overhead, null).issue.type, 'empty');
  assert.equal(parseCell(overhead, '::evidence').issue.type, 'category');
});

test('parseCell allows several categories only for multi-category dimensions', () => {
  const multi = parseCell(purpose, 'Representation; Analysis::both');
  assert.deepEqual(multi.categories, ['Representation', 'Analysis']);
  assert.equal(multi.issue, undefined);
  assert.equal(parseCell(overhead, 'Low; High::x').issue.type, 'category');
  assert.equal(parseCell(purpose, 'Analysis; Unknown::x').issue.type, 'category');
});

test('parseSheet builds tactics grouped by ID and numbered within each ID', () => {
  const rows = [HEADER, validRow('A'), validRow('B'), validRow('A')];
  const { tactics, ids, issues } = parseSheet(rows);
  assert.deepEqual(issues, []);
  assert.deepEqual(ids, ['A', 'B']);
  assert.deepEqual(tactics.map((t) => [t.key, t.row]), [['A#1', 2], ['B#1', 3], ['A#2', 4]]);
  assert.equal(tacticLabel(tactics[2]), 'A · T2');
  assert.equal(tactics[0].info.Description, 'A tactic');
});

test('parseSheet skips blank rows but keeps spreadsheet row numbers', () => {
  const rows = [HEADER, validRow('A'), ['', '  '], validRow('B', { Memory: 'High' })];
  const { tactics, issues } = parseSheet(rows, 1);
  assert.equal(tactics.length, 2);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].row, 4);
  assert.equal(issues[0].column, 'Memory');
  assert.equal(issues[0].type, 'separator');
});

test('parseSheet reports missing dimension columns and suggests the likely column', () => {
  const header = HEADER.map((h) => (h === 'Overhead' ? 'Resources: Overhead' : h)).filter((h) => h !== 'Memory');
  const rows = [header, validRow('A').filter((_, i) => HEADER[i] !== 'Memory')];
  const { tactics, issues, ignoredColumns } = parseSheet(rows);
  const missing = issues.filter((i) => i.type === 'column').map((i) => i.column).sort();
  assert.deepEqual(missing, ['Memory', 'Overhead']);
  assert.match(issues.find((i) => i.column === 'Overhead').message, /Found "Resources: Overhead"/);
  assert.deepEqual(ignoredColumns, ['Resources: Overhead']);
  assert.equal(tactics[0].values.Memory.defined, false);
  assert.equal(tactics[0].values.Memory.missingColumn, true);
});

test('parseSheet requires exact column names', () => {
  const header = HEADER.map((h) => (h === 'Purpose' ? 'purpose' : h));
  const { issues } = parseSheet([header, validRow('A')]);
  assert.equal(issues.length, 1);
  assert.match(issues[0].message, /Found "purpose": rename it to "Purpose"/);
});

test('parseSheet reports a missing ID column and rows without an ID', () => {
  const noIdColumn = parseSheet([HEADER.slice(1), validRow('A').slice(1)]);
  assert.ok(noIdColumn.issues.some((i) => i.type === 'column' && i.column === 'ID'));
  assert.equal(noIdColumn.tactics[0].id, 'Row 2');

  const emptyId = parseSheet([HEADER, validRow('')]);
  assert.ok(emptyId.issues.some((i) => i.type === 'id' && i.row === 2));
});

test('parseSheet reports duplicated dimension columns and files without data', () => {
  const header = [...HEADER, 'Memory'];
  assert.ok(parseSheet([header, [...validRow('A'), 'Low::']]).issues.some((i) => /appears 2 times/.test(i.message)));
  assert.ok(parseSheet([HEADER]).issues.some((i) => i.type === 'empty-file'));
  assert.ok(parseSheet([]).issues.some((i) => i.type === 'empty-file'));
});

test('compareDimensions flags dimensions identical across the selected tactics', () => {
  const { tactics } = parseSheet([HEADER, validRow('A'), validRow('B', { Memory: 'High::x', Overhead: '?' }), validRow('C', { Overhead: '?' })]);
  const byName = Object.fromEntries(compareDimensions(tactics).map((c) => [c.dimension.name, c.same]));
  assert.equal(byName.Purpose, true);
  assert.equal(byName.Memory, false);
  assert.equal(byName.Overhead, false);
  // a single tactic is never "the same as the others"
  assert.equal(compareDimensions(tactics.slice(0, 1))[0].same, false);
  // undefined everywhere is not reported as identical
  assert.equal(Object.fromEntries(compareDimensions(tactics.slice(1)).map((c) => [c.dimension.name, c.same])).Overhead, false);
});

test('distribution places each tactic under its categories and collects "?"', () => {
  const { tactics } = parseSheet([
    HEADER,
    validRow('A', { Purpose: 'Representation; Analysis::x' }),
    validRow('B', { Purpose: '?' }),
  ]);
  const purposeBuckets = distribution(tactics).find((d) => d.dimension.name === 'Purpose').buckets;
  const counts = Object.fromEntries(purposeBuckets.map((b) => [b.category, b.tactics.length]));
  assert.deepEqual(counts, { Identification: 0, Representation: 1, Analysis: 1, Mitigation: 0, '?': 1 });
  const memory = distribution(tactics).find((d) => d.dimension.name === 'Memory').buckets;
  assert.equal(memory.some((b) => b.category === '?'), false);
});
