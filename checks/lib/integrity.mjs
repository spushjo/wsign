// The baseline must be the one that was captured: every file listed, every hash right, nothing extra.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { BASELINE, FIXTURES } from '../config.mjs';

export const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

export async function checkBaseline(dir = BASELINE) {
  const failures = [];
  const manifestBytes = fs.readFileSync(path.join(dir, 'manifest.json'));
  const listed = JSON.parse(manifestBytes).files;
  const manifestSha256 = sha256(manifestBytes);
  const names = Object.keys(listed);
  let next = 0; let passed = 0;
  await Promise.all(Array.from({ length: 32 }, async () => {
    while (next < names.length) {
      const file = names[next++];
      let actual;
      try { actual = sha256(await fs.promises.readFile(path.join(dir, file))); } catch { actual = 'missing'; }
      if (actual === listed[file]) passed++; else failures.push({ file: `baseline/${file}`, expected: listed[file], actual });
    }
  }));
  const found = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(dir, path.join(e.parentPath, e.name)).replaceAll('\\', '/'));
  for (const f of found) if (f !== 'manifest.json' && !(f in listed)) failures.push({ file: `baseline/${f}`, expected: 'not in the manifest, so not in baseline/', actual: 'present' });
  for (const f of ['contexts.json', 'assets.json', 'references/index.json', '../stories.json']) {
    const made = readFixtureHash(path.join(FIXTURES, f));
    if (made === manifestSha256) passed++; else failures.push({ file: path.posix.join('checks/fixtures', f), expected: `built from the manifest with SHA-256 ${manifestSha256}`, actual: made });
  }
  return { passed, failures, manifestSha256 };
}
const readFixtureHash = (f) => { try { return readJson(f).manifestSha256; } catch (e) { return e.message; } };
