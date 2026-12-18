// Run this from the repository root. The review files stay outside the app.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const dir = resolve(process.argv[2] || 'test-results/rack-study');
const modules = ['capture', 'reference', 'sprites', 'pseudo', 'compare', 'package'];
for (const name of modules) {
  if (name === 'capture' && process.env.REUSE_STAGE === '1') continue;
  execFileSync(process.execPath, [fileURLToPath(new URL(name + '.mjs', import.meta.url)), dir], {
    stdio: 'inherit',
  });
}
