// Every browser module must at least parse; render.js and main.js need a DOM to run,
// so they are checked with `node --check` instead of being executed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const srcDir = fileURLToPath(new URL('../src/', import.meta.url));

for (const file of readdirSync(srcDir).filter((f) => f.endsWith('.js'))) {
  test(`src/${file} has valid syntax`, () => {
    assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', `${srcDir}${file}`], { stdio: 'pipe' }));
  });
}

test('render.js and colors.js can be imported without a browser', async () => {
  const render = await import('../src/render.js');
  const colors = await import('../src/colors.js');
  assert.equal(typeof render.renderCompare, 'function');
  assert.equal(typeof colors.idHue(3), 'number');
});
