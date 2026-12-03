import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DIMENSIONS, GROUPS, ID_COLUMN, INFO_COLUMNS, SEPARATOR, UNDEFINED, findCategory } from '../src/taxonomy.js';

test('the classification framework has 14 uniquely named dimensions, each in a known group', () => {
  assert.equal(DIMENSIONS.length, 14);
  assert.equal(new Set(DIMENSIONS.map((d) => d.name)).size, 14);
  const groups = new Set(GROUPS.map((g) => g.id));
  for (const d of DIMENSIONS) assert.ok(groups.has(d.group), d.name);
  for (const g of GROUPS) assert.ok(DIMENSIONS.some((d) => d.group === g.id), g.id);
});

test('categories are unique, described, and do not clash with the cell syntax', () => {
  for (const d of DIMENSIONS) {
    assert.ok(d.description, d.name);
    assert.ok(d.categories.length >= 2, d.name);
    assert.equal(new Set(d.categories.map((c) => c.name.toLowerCase())).size, d.categories.length, d.name);
    for (const c of d.categories) {
      assert.ok(c.description, `${d.name}/${c.name}`);
      assert.ok(!c.name.includes(SEPARATOR) && !c.name.includes(';') && c.name !== UNDEFINED, c.name);
    }
  }
});

test('ordinal dimensions give every category a numeric level', () => {
  for (const d of DIMENSIONS.filter((x) => x.kind === 'ordinal')) {
    for (const c of d.categories) assert.equal(typeof c.level, 'number', `${d.name}/${c.name}`);
  }
});

test('non-dimension columns do not clash with dimension names', () => {
  const names = new Set(DIMENSIONS.map((d) => d.name));
  for (const c of [ID_COLUMN, ...INFO_COLUMNS]) assert.ok(!names.has(c), c);
});

test('findCategory ignores case and surrounding spaces', () => {
  const tf = DIMENSIONS.find((d) => d.name === 'Technical Foundation');
  assert.equal(findCategory(tf, ' learning BASED ').name, 'Learning based');
  assert.equal(findCategory(tf, 'Learning'), undefined);
});
