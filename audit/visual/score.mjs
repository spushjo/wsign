// Scores verdicts.csv against the key. node audit/visual/score.mjs --key <key> --verdicts <csv> --work <work folder>
import fs from 'node:fs'; import path from 'node:path';
const arg = (n) => process.argv[process.argv.indexOf(`--${n}`) + 1];
const { key } = JSON.parse(fs.readFileSync(arg('key'))), diff = JSON.parse(fs.readFileSync(path.join(arg('work'), 'diff.json')));
const cells = (l) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const x = l[i]; if (q) { if (x === '"') { if (l[i + 1] === '"') { c += x; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { o.push(c); c = ''; } else c += x; } return [...o, c].map((s) => s.trim()); };
const rows = fs.readFileSync(arg('verdicts'), 'utf8').replace(/^\ufeff/, '').split(/\r?\n/).filter(Boolean).map(cells).filter((r) => /^\d+/.test(r[0]));
const said = new Map(rows.map((r) => [r[0].match(/\d+/)[0].padStart(3, '0'), { verdict: r[1].toLowerCase(), what: r[2], where: r[3], confidence: r[4] }]));
const missing = key.filter((k) => !/^(same|different)$/.test(said.get(k.pair)?.verdict ?? '')); if (missing.length) { console.log('INCOMPLETE:', missing.map((k) => k.pair).join(', ')); process.exit(2); }
const all = key.map((k) => ({ ...k, ...said.get(k.pair), pixels: diff.find((d) => d.n === k.job) }));
const missed = all.filter((k) => k.set === 'planted' && k.verdict === 'same'), falseAlarms = all.filter((k) => k.set === 'same' && k.verdict === 'different');
const line = (k) => `${k.pair} ${k.id} ${k.mode} ${k.width}px live=${k.live} | ${k.verdict} (${k.confidence}) ${k.what ?? ''} @ ${k.where ?? ''} | pixels ${k.pixels.any} max ${k.pixels.max}${k.change ? ' | planted ' + JSON.stringify(k.change) : ''}`;
console.log(`planted: ${10 - missed.length} of 10 found; identical: ${10 - falseAlarms.length} of 10 recognised; ${missed.length > 2 || falseAlarms.length > 2 ? 'NOT RELIABLE' : 'RELIABLE'}`);
console.log('\n# planted'); all.filter((k) => k.set === 'planted').forEach((k) => console.log(line(k)));
console.log('\n# identical'); all.filter((k) => k.set === 'same').forEach((k) => console.log(line(k)));
const real = all.filter((k) => k.set === 'real'); console.log(`\n# real: ${real.filter((k) => k.verdict === 'different').length} different, ${real.filter((k) => k.verdict === 'same').length} same`);
real.filter((k) => k.verdict === 'different' || k.pixels.max > 8).forEach((k) => console.log(line(k)));
