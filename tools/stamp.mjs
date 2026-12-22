// Writes a fingerprint of the app's files into sw.js, so phones notice when there is a new version.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
export const read = f => readFileSync(new URL(f === './' ? 'index.html' : f, root));
const sw = read('sw.js').toString();
export const files = [...sw.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
export const current = sw.match(/VERSION = '([^']*)'/)[1];

export function fingerprint() {
  const hash = createHash('sha256');
  // Line endings differ between Windows and Linux checkouts, so text is compared without them.
  for (const f of files) hash.update(f).update(/\.(png|woff2)$/.test(f) ? read(f) : read(f).toString().replace(/\r\n/g, '\n'));
  return hash.digest('hex').slice(0, 10);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('sw.js', root), sw.replace(/VERSION = '[^']*'/, `VERSION = '${fingerprint()}'`));
  console.log('Stamped', fingerprint());
}
