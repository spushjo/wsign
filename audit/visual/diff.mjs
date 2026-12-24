// Pixel differences between the two images of each job. node audit/visual/diff.mjs --work <folder> ; prints totals per set, saves details to <folder>/diff.json
import fs from 'node:fs'; import path from 'node:path'; import { PNG } from 'pngjs'; import pixelmatch from 'pixelmatch';
const W = process.argv[process.argv.indexOf('--work') + 1], jobs = JSON.parse(fs.readFileSync(path.join(W, 'jobs.json'))), out = [];
for (const j of jobs) {
  const [a, b] = ['live', 'other'].map((x) => PNG.sync.read(fs.readFileSync(path.join(W, `${j.n}-${x}.png`))));
  if (a.width !== b.width || a.height !== b.height) { out.push({ n: j.n, set: j.set, size: [a.width, a.height, b.width, b.height] }); continue; }
  let any = 0, max = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < a.data.length; i += 4) { const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])); if (d) { any++; max = Math.max(max, d); if (d > 8) { const p = i / 4, x = p % a.width, y = (p - x) / a.width; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } }
  out.push({ n: j.n, set: j.set, id: j.id, mode: j.mode, w: j.w, total: a.width * a.height, any, max, match: pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.1 }), box: x1 < 0 ? null : [x0, y0, x1, y1] });
}
fs.writeFileSync(path.join(W, 'diff.json'), JSON.stringify(out, null, 1));
for (const s of ['real', 'same', 'planted']) { const l = out.filter((o) => o.set === s); console.log(s, { pairs: l.length, sizeMismatch: l.filter((o) => o.size).length, noPixelDiffers: l.filter((o) => o.any === 0).length, onlyFaint: l.filter((o) => o.any && o.max <= 8).length, visible: l.filter((o) => o.max > 8).length }); }
