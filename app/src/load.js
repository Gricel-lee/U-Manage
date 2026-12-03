// Reads .xlsx / .xls / .csv files into rows of text, using SheetJS (vendor/xlsx.mjs).

import * as XLSX from '../vendor/xlsx.mjs';

export const ACCEPTED_EXTENSIONS = ['.xlsx', '.xls', '.csv'];

/**
 * @param {ArrayBuffer|Uint8Array} bytes  file contents
 * @param {string} fileName               used to detect CSV files
 * @returns {{ rows: string[][], firstRow: number, sheetName: string, sheetCount: number }}
 */
export function readSpreadsheet(bytes, fileName) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const isCsv = fileName.toLowerCase().endsWith('.csv');
  let workbook;
  try {
    workbook = isCsv
      ? // decode as UTF-8 ourselves so accented characters and the BOM are handled correctly
        XLSX.read(new TextDecoder('utf-8').decode(data).replace(/^﻿/, ''), { type: 'string', raw: true })
      : XLSX.read(data, { type: 'array' });
  } catch (error) {
    throw new Error(`"${fileName}" could not be read as a spreadsheet (${error.message}).`);
  }
  const sheetName = workbook.SheetNames[0];
  const sheet = sheetName && workbook.Sheets[sheetName];
  if (!sheet || !sheet['!ref']) {
    return { rows: [], firstRow: 1, sheetName: sheetName || '', sheetCount: workbook.SheetNames.length };
  }
  const range = XLSX.utils.decode_range(sheet['!ref']);
  const rows = XLSX.utils
    .sheet_to_json(sheet, { header: 1, defval: '', raw: false, blankrows: true })
    .map((row) => row.map((cell) => (cell == null ? '' : String(cell))));
  // The header is the first non-blank row; keep track of its spreadsheet row number.
  let skip = 0;
  while (skip < rows.length && rows[skip].every((cell) => cell.trim() === '')) skip++;
  return {
    rows: rows.slice(skip),
    firstRow: range.s.r + 1 + skip,
    sheetName,
    sheetCount: workbook.SheetNames.length,
  };
}

/** Build a CSV template with the expected columns and one example row. */
export function templateCsv(columns, exampleRow) {
  const escape = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [columns, exampleRow].map((row) => row.map(escape).join(',')).join('\n') + '\n';
}
