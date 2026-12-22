import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('the reader preserves published links across gaps and counts only listed entries', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'archive-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const src = join(cwd, 'docs/conversations');
  mkdirSync(src, { recursive: true });
  mkdirSync(join(cwd, 'scripts'));
  writeFileSync(join(cwd, 'scripts/conversations.html'), '%%chapters%%/%%count%%\n%%toc%%%%opts%%%%blocks%%');
  const build = () => execFileSync(process.execPath,
    [fileURLToPath(new URL('../scripts/build-conversations.mjs', import.meta.url))], { cwd, stdio: 'pipe' });
  const index = `# Archive

Links

Intro

| 1 | 日付 | 001 | [First](001-first.md) |
| 3 | 日付 | 005–006 | [Last](003-last.md) |

## 話題を追って読む
Topics
## 収録と編集の方針
Notes`;
  const turn = id => `<a name="turn-${id}"></a>\n\n## ${id}　Title\n\nText`;
  writeFileSync(join(src, 'README.md'), index);
  writeFileSync(join(src, '001-first.md'), '# 第1章　First\n\nDate\n\n[Next](003-last.md)\n\nRefs\n\n' + turn('001'));
  writeFileSync(join(src, '002-unlisted.md'), 'Unlisted text');
  writeFileSync(join(src, '003-last.md'), '# 第3章　Last\n\nDate\n\nIntro\n\nRefs\n\n' + turn('005') + '\n\n' + turn('006'));
  build();
  const html = readFileSync(join(cwd, 'dist/conversations/index.html'), 'utf8');
  assert.match(html, /^2\/3\n/);
  assert.match(html, /href="#ch-3">Next/);
  assert.match(html, /value="ch-3"/);
  assert.match(html, /id="turn-005"/);
  assert.doesNotMatch(html, /ch-2|turn-002|Unlisted text/);

  writeFileSync(join(src, 'README.md'), index.replace('005–006', '005–007'));
  assert.throws(build, /003-last\.md/);
});
