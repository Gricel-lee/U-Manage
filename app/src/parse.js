// Turns the rows of a spreadsheet into uncertainty tactics and a list of problems.
// Pure functions only (no DOM), so they can be tested with `node --test`.

import {
  DIMENSIONS,
  ID_COLUMN,
  INFO_COLUMNS,
  MULTI_SEPARATOR,
  SEPARATOR,
  UNDEFINED,
  findCategory,
} from './taxonomy.js';

/**
 * Parse one cell of a dimension column.
 * Valid forms: "Category::evidence", "Category::", "?" and "?::evidence".
 * Returns { categories: string[], evidence: string, defined: boolean, raw, issue? }.
 * When the cell is invalid, `issue` explains how to fix it; the cell is then
 * shown as "?" unless the category itself could still be recognised.
 */
export function parseCell(dimension, value) {
  const raw = value == null ? '' : String(value).trim();
  const result = { categories: [], evidence: '', defined: false, raw };

  if (raw === '') {
    result.issue = {
      type: 'empty',
      message: `Empty cell. Write "${UNDEFINED}" if this dimension is not classified.`,
    };
    return result;
  }
  if (raw === UNDEFINED) return result;

  const at = raw.indexOf(SEPARATOR);
  if (at === -1) {
    // Still show the category if the whole text is a valid one, but report the format problem.
    const categories = matchCategories(dimension, raw);
    if (categories.ok) {
      result.categories = categories.names;
      result.defined = true;
    }
    result.issue = {
      type: 'separator',
      message: categories.ok
        ? `Missing "${SEPARATOR}". Write "${raw}${SEPARATOR}" followed by the evidence (the evidence may be empty).`
        : `Missing "${SEPARATOR}". Write the category, then "${SEPARATOR}", then the evidence. Allowed categories: ${allowed(dimension)}.`,
    };
    return result;
  }

  const head = raw.slice(0, at).trim();
  result.evidence = raw.slice(at + SEPARATOR.length).trim();
  if (head === UNDEFINED) return result;
  if (head === '') {
    result.issue = {
      type: 'category',
      message: `No category before "${SEPARATOR}". Allowed categories: ${allowed(dimension)}, or "${UNDEFINED}" if not classified.`,
    };
    return result;
  }

  const categories = matchCategories(dimension, head);
  if (!categories.ok) {
    result.issue = {
      type: 'category',
      message: `Unknown category "${categories.unknown.join(`${MULTI_SEPARATOR} `)}". Allowed categories: ${allowed(dimension)}${
        dimension.multi ? ` (several can be combined with "${MULTI_SEPARATOR}")` : ''
      }, or "${UNDEFINED}" if not classified.`,
    };
    return result;
  }
  result.categories = categories.names;
  result.defined = true;
  return result;
}

function matchCategories(dimension, text) {
  const parts = dimension.multi
    ? text.split(MULTI_SEPARATOR).map((p) => p.trim()).filter(Boolean)
    : [text.trim()];
  const names = [];
  const unknown = [];
  for (const part of parts) {
    const category = findCategory(dimension, part);
    if (category) {
      if (!names.includes(category.name)) names.push(category.name);
    } else {
      unknown.push(part);
    }
  }
  return { ok: unknown.length === 0 && names.length > 0, names, unknown };
}

function allowed(dimension) {
  return dimension.categories.map((c) => `"${c.name}"`).join(', ');
}

/**
 * Parse a whole sheet.
 * @param {Array<Array<unknown>>} rows  rows[0] is the header row
 * @param {number} firstRow             spreadsheet row number of rows[0] (1 in most files)
 * @returns {{ tactics, ids, issues, ignoredColumns }}
 */
export function parseSheet(rows, firstRow = 1) {
  const issues = [];
  const header = (rows[0] || []).map((h) => (h == null ? '' : String(h).trim()));

  const columnOf = (name) => header.indexOf(name);
  const idCol = columnOf(ID_COLUMN);
  if (idCol === -1) {
    issues.push({
      type: 'column',
      column: ID_COLUMN,
      message: `Missing column "${ID_COLUMN}". Add a column named exactly "${ID_COLUMN}" that groups the uncertainty tactics.${hintFor(ID_COLUMN, header)}`,
    });
  }

  const dimCols = new Map();
  for (const dimension of DIMENSIONS) {
    const col = columnOf(dimension.name);
    if (col === -1) {
      issues.push({
        type: 'column',
        column: dimension.name,
        message: `Missing column "${dimension.name}". Its cells are shown as "${UNDEFINED}".${hintFor(dimension.name, header)}`,
      });
    } else {
      dimCols.set(dimension.name, col);
    }
    const duplicates = header.filter((h) => h === dimension.name).length;
    if (duplicates > 1) {
      issues.push({
        type: 'column',
        column: dimension.name,
        message: `Column "${dimension.name}" appears ${duplicates} times; only the first one is used.`,
      });
    }
  }

  const known = new Set([ID_COLUMN, ...INFO_COLUMNS, ...DIMENSIONS.map((d) => d.name)]);
  const ignoredColumns = header.filter((h) => h !== '' && !known.has(h));

  const tactics = [];
  const ids = [];
  const countById = new Map();
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i] || [];
    if (row.every((c) => c == null || String(c).trim() === '')) continue;
    const rowNumber = firstRow + i;

    let id = idCol === -1 ? '' : String(row[idCol] ?? '').trim();
    if (id === '') {
      id = `Row ${rowNumber}`;
      if (idCol !== -1) {
        issues.push({ type: 'id', row: rowNumber, column: ID_COLUMN, message: `Row ${rowNumber} has no ID.` });
      }
    }
    if (!countById.has(id)) {
      countById.set(id, 0);
      ids.push(id);
    }
    const number = countById.get(id) + 1;
    countById.set(id, number);

    const info = {};
    for (const name of INFO_COLUMNS) {
      const col = columnOf(name);
      info[name] = col === -1 ? '' : String(row[col] ?? '').trim();
    }

    const values = {};
    for (const dimension of DIMENSIONS) {
      const col = dimCols.get(dimension.name);
      if (col === undefined) {
        values[dimension.name] = { categories: [], evidence: '', defined: false, raw: '', missingColumn: true };
        continue;
      }
      const cell = parseCell(dimension, row[col]);
      values[dimension.name] = cell;
      if (cell.issue) {
        issues.push({
          type: cell.issue.type,
          row: rowNumber,
          column: dimension.name,
          value: cell.raw,
          id,
          message: cell.issue.message,
        });
      }
    }

    tactics.push({ key: `${id}#${number}`, id, number, row: rowNumber, info, values });
  }

  if (tactics.length === 0) {
    issues.push({ type: 'empty-file', message: 'The file has no uncertainty tactics (no rows below the header).' });
  }
  return { tactics, ids, issues, ignoredColumns };
}

// Suggest the column the user probably meant (e.g. "purpose" or "Resources: Overhead").
function hintFor(name, header) {
  const target = normalise(name);
  const match = header.find((h) => h !== name && h !== '' && (normalise(h) === target || normalise(h).endsWith(target)));
  return match ? ` Found "${match}": rename it to "${name}".` : '';
}

function normalise(s) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Short label for a tactic, e.g. "2025ZhangJSS · T2". */
export function tacticLabel(tactic) {
  return `${tactic.id} · T${tactic.number}`;
}

/**
 * Comparison model for the selected tactics: one entry per dimension, with
 * `same` = true when every selected tactic has the same (defined) value.
 */
export function compareDimensions(tactics) {
  return DIMENSIONS.map((dimension) => {
    const keys = tactics.map((t) => valueKey(t.values[dimension.name]));
    const same = tactics.length > 1 && keys.every((k) => k === keys[0]) && keys[0] !== UNDEFINED;
    return { dimension, same };
  });
}

function valueKey(cell) {
  return cell && cell.defined ? [...cell.categories].sort().join('|') : UNDEFINED;
}

/**
 * Distribution model for the classification framework map: for every dimension and category,
 * the selected tactics classified under it ("?" collects unclassified ones).
 */
export function distribution(tactics) {
  return DIMENSIONS.map((dimension) => {
    const buckets = dimension.categories.map((category) => ({ category: category.name, tactics: [] }));
    const undefinedBucket = { category: UNDEFINED, tactics: [] };
    for (const tactic of tactics) {
      const cell = tactic.values[dimension.name];
      if (!cell || !cell.defined) {
        undefinedBucket.tactics.push(tactic);
        continue;
      }
      for (const name of cell.categories) {
        buckets.find((b) => b.category === name).tactics.push(tactic);
      }
    }
    if (undefinedBucket.tactics.length) buckets.push(undefinedBucket);
    return { dimension, buckets };
  });
}
