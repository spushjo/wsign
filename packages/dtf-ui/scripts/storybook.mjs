// Runs Storybook with an upper-case drive letter. Editors on Windows open folders as c:\, and Storybook then
// writes absolute story paths into the build, so every story comes up empty.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const upper = (p) => p.replace(/^[a-z]:/, (d) => d.toUpperCase());
const cwd = upper(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const manifest = upper(createRequire(path.join(cwd, 'package.json')).resolve('storybook/package.json'));
const { bin } = JSON.parse(fs.readFileSync(manifest, 'utf8'));
const cli = path.join(path.dirname(manifest), typeof bin === 'string' ? bin : bin.storybook);
const child = spawn(process.execPath, [cli, ...process.argv.slice(2)], { cwd, stdio: 'inherit', env: { ...process.env, PWD: cwd, INIT_CWD: cwd } });
child.on('exit', (code) => process.exit(code ?? 1));
