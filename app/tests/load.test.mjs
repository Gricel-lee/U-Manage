import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as XLSX from '../vendor/xlsx.mjs';
import { readSpreadsheet, templateCsv } from '../src/load.js';
import { parseSheet } from '../src/parse.js';
import { DIMENSIONS } from '../src/taxonomy.js';

const encode = (text) => new TextEncoder().encode(text);

test('reads a UTF-8 CSV with a BOM, quoted commas and line breaks', () => {
  const csv = '﻿ID,Description,Overhead\n"2024Café","a, b",Low::"line 1\nline 2"\n';
  const { rows, firstRow } = readSpreadsheet(encode(csv), 'data.CSV');
  assert.equal(firstRow, 1);
  assert.deepEqual(rows[0], ['ID', 'Description', 'Overhead']);
  assert.equal(rows[1][0], '2024Café');
  assert.equal(rows[1][1], 'a, b');
});

test('keeps CSV values as text (IDs that look like numbers or dates are not converted)', () => {
  const { rows } = readSpreadsheet(encode('ID,Overhead\n0012,Low::\n2024-01-02,High::\n'), 'x.csv');
  assert.equal(rows[1][0], '0012');
  assert.equal(rows[2][0], '2024-01-02');
});

test('reads the first sheet of an .xlsx file and reports where the table starts', () => {
  const sheet = XLSX.utils.aoa_to_sheet([['ID', 'Overhead'], ['A', 'Low::x']], { origin: 'B3' });
  const extra = XLSX.utils.aoa_to_sheet([['ignored']]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Tactics');
  XLSX.utils.book_append_sheet(wb, extra, 'Other');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const result = readSpreadsheet(bytes, 'file.xlsx');
  assert.equal(result.sheetName, 'Tactics');
  assert.equal(result.sheetCount, 2);
  assert.equal(result.firstRow, 3);
  assert.deepEqual(result.rows[1], ['', 'A', 'Low::x']); // column A stays (blank), so columns keep their letters
  // row numbers in problems match the spreadsheet (B3 header -> data on row 4)
  const { issues } = parseSheet(result.rows, result.firstRow);
  assert.ok(issues.filter((i) => i.row).every((i) => i.row === 4));
});

test('handles an empty workbook and rejects files that are not spreadsheets', () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), 'Empty');
  const empty = readSpreadsheet(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), 'e.xlsx');
  assert.deepEqual(empty.rows, []);
  assert.throws(() => readSpreadsheet(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]), 'broken.xlsx'), /could not be read/);
});

test('the CSV template round-trips into a file without problems', () => {
  const columns = ['ID', 'Description', ...DIMENSIONS.map((d) => d.name)];
  const example = ['T-1', 'Uses "quotes", commas', ...DIMENSIONS.map((d) => `${d.categories[0].name}::evidence, with comma`)];
  const { rows } = readSpreadsheet(encode(templateCsv(columns, example)), 'template.csv');
  assert.deepEqual(rows[1], example);
  const { issues, tactics } = parseSheet(rows);
  assert.deepEqual(issues, []);
  assert.equal(tactics.length, 1);
});
