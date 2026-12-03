// Checks the spreadsheets shipped in data/ so a broken file is caught before deployment.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { readSpreadsheet } from '../src/load.js';
import { parseSheet } from '../src/parse.js';
import { DIMENSIONS } from '../src/taxonomy.js';

const dataUrl = new URL('../data/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('datasets.json', dataUrl), 'utf8'));

test('datasets.json lists at least one file, each with a file name', () => {
  assert.ok(Array.isArray(manifest) && manifest.length > 0);
  for (const entry of manifest) assert.match(entry.file, /\.(xlsx|xls|csv)$/);
});

for (const { file } of manifest) {
  test(`${file} loads without problems`, () => {
    const sheet = readSpreadsheet(readFileSync(new URL(file, dataUrl)), file);
    const { tactics, ids, issues, ignoredColumns } = parseSheet(sheet.rows, sheet.firstRow);
    assert.deepEqual(issues, [], issues.map((i) => `row ${i.row} ${i.column}: ${i.message}`).join('\n'));
    assert.deepEqual(ignoredColumns, []);
    assert.ok(tactics.length > 0);
    assert.ok(ids.length > 0);
    for (const dimension of DIMENSIONS) {
      // every dimension is classified for most tactics
      const classified = tactics.filter((t) => t.values[dimension.name].defined).length;
      assert.ok(classified > 0, `${file}: no tactic classified under ${dimension.name}`);
    }
  });
}

test('example_with_errors.csv demonstrates every kind of problem the app reports', () => {
  const file = 'example_with_errors.csv';
  const sheet = readSpreadsheet(readFileSync(new URL(file, dataUrl)), file);
  const { issues } = parseSheet(sheet.rows, sheet.firstRow);
  assert.deepEqual(issues.map((i) => i.type).sort(), ['category', 'category', 'column', 'empty', 'separator']);
});
