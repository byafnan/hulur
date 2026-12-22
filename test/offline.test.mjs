import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { files, current, fingerprint, read } from '../tools/stamp.mjs';

test('every source file and font is saved for offline use', () => {
  const root = new URL('../', import.meta.url);
  const needed = [
    ...readdirSync(new URL('src', root)).map(f => `src/${f}`),
    ...readdirSync(new URL('vendor/fonts', root)).filter(f => f.endsWith('.woff2')).map(f => `vendor/fonts/${f}`),
    ...[...read('index.html').toString().matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]),
  ];
  for (const f of needed) assert.ok(files.includes(f), `${f} is missing from sw.js`);
});

test('sw.js was stamped after the last change', () => {
  assert.equal(current, fingerprint(), 'run: npm run stamp');
});
