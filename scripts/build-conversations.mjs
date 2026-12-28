// Publish only the chapters listed in the edited Markdown index and the images they use.
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import { marked } from 'marked';

// A curated game release excludes the project's documentation site.
if (process.env.BM_DEPLOYMENT) process.exit(0);
// A standalone archive export may contain only the conversation chapters.
const references = existsSync('docs/research/games.md')
  ? await import('./reference-atlas/build.mjs') : null;
const turnCounts = new Map();

const src = 'docs/conversations';
const dest = 'dist/conversations';
const repo = 'https://github.com/hiroshi-manabe/base-mahjong/blob/main/';
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const index = read(src + '/README.md');
const [contents, topics, policy] = index.split(/^## (?:話題を追って読む|収録と編集の方針)$/m);
// Published chapter and turn numbers are permanent links. The index can
// skip withdrawn chapters, but each listed turn range must be complete.
const chapters = new Map();
let previousChapter = 0, previousTurn = 0;
for (const row of contents.split('\n').filter(line => /^\|\s*\d/.test(line))) {
  const [, number, , range, ref] = row.split('|').map(cell => cell.trim());
  const file = ref.match(/\]\((\d{3,}-[\w-]+\.md)\)$/)?.[1];
  const n = Number(number);
  const [first, last = first] = range.split('–').map(Number);
  assert(file && n === parseInt(file, 10) && n > previousChapter, row);
  assert(first > previousTurn && last >= first, row);
  chapters.set(file, { n, first, last });
  previousChapter = n;
  previousTurn = last;
}
assert(chapters.size && topics && policy, 'Missing chapter list or editorial notes');

const photos = new Map();
mkdirSync(dest + '/images', { recursive: true });
function link(attr, url) {
  if (attr === 'href' && /^(?:https?:\/\/|#)/.test(url)) return 'href="' + url + '"';
  const [file, fragment] = url.split('#');
  const chapter = chapters.get(file);
  if (chapter) return 'href="#' + (fragment || 'ch-' + chapter.n) + '"';
  assert(!/^\d{3,}-[\w-]+\.md$/.test(file), 'Unlisted chapter ' + file);
  if (file === 'README.md') return 'href="#index"';

  const target = path.join(src, file);
  assert(/^[\w./-]+$/.test(target) && !target.startsWith('..'), 'Invalid reference ' + url);
  if (/\.(?:png|webp|jpe?g)$/.test(target)) {
    assert(target.startsWith('docs/') && realpathSync(target) === realpathSync('.') + '/' + target);
    if (!photos.has(target)) {
      const name = 'images/' + photos.size + '-' + path.basename(target);
      copyFileSync(target, dest + '/' + name);
      photos.set(target, name);
    }
    const extra = attr === 'src' ? ' loading="lazy" role="button" tabindex="0"' : '';
    return attr + '="' + photos.get(target) + '" data-photo' + extra;
  }
  assert.equal(attr, 'href', 'Only repository images may be embedded');
  assert(existsSync(target), 'Missing repository link ' + url);
  const local = references?.localPath(target, fragment);
  if (local) {
    const source = /^s\d+$/.test(fragment) ? ' data-source="' + fragment.toUpperCase() + '"' : '';
    return 'href="../references/' + local + '"' + source;
  }
  return 'href="' + repo + target + (fragment ? '#' + fragment : '') + '"';
}

function render(text) {
  return marked.parse(text.trim())
    .replace(/(href|src)="([^"]+)"/g, (_, attr, url) => link(attr, url))
    .replaceAll('<table>', '<div class="scroll"><table>').replaceAll('</table>', '</table></div>')
    .replaceAll('<details>', '<details class="answer">')
    .replace(/<p>(?=<strong>開発者)/g, '<p class="speaker">')
    .replace(/<p>(?=<strong>Codex の回答要旨)/g, '<p class="reply">')
    .replace(/<p>(?=関連する変更|編集注)/g, '<p class="note">');
}

const page = {
  namedSubjects: JSON.stringify(references?.namedSubjects || {}).replaceAll('<', '\\u003c'),
  chapters: chapters.size, count: 0, toc: '', opts: '', blocks: '',
  lead: render(contents.split('\n\n')[2]), intro: render(topics), edit: render(policy),
};
for (const [file, { n, first, last }] of chapters) {
  const label = String(n).padStart(2, '0');
  const [header, ...entries] = read(src + '/' + file).split(/<a name="turn-(\d+)"><\/a>/);
  const [heading, date, lead, refs] = header.trim().split('\n\n');
  assert(heading.startsWith('# 第' + n + '章　') && entries.length, file);
  assert.equal(entries.length, 2 * (last - first + 1), file);
  const title = marked.parseInline(heading.split('　').slice(1).join('　'));
  page.toc += '<a href="#ch-' + n + '"><span>' + label + '</span>' + title + '</a>\n';
  page.opts += '<option value="ch-' + n + '">' + label + '　' + title + '</option>\n';
  page.blocks += '<section id="ch-' + n + '"><header><small>第' + n + '章　 · 　' + date.split('（')[0] +
    '</small><h2>' + title + '</h2>' + render(lead) + '<div class="note">' + render(refs) + '</div></header>\n';

  for (let j = 0; j < entries.length; j += 2) {
    const id = entries[j];
    // Only drop the Markdown chapter navigation or a date boundary after a turn.
    const entry = entries[j + 1].trim().replace(/\n\n---\n\n(?:\[.*|\*\*\d+月\d+日\*\*)$/, '');
    const [head, ...body] = entry.split('\n');
    assert.equal(Number(id), first + j / 2, file);
    page.count++;
    assert(head.startsWith('## ' + id + '　'), head);
    const subject = marked.parseInline(head.slice(4 + id.length));
    const codes = references?.subjectCodes(entry) || [];
    for (const code of codes) turnCounts.set(code, (turnCounts.get(code) || 0) + 1);
    const related = codes.map(code => '<a href="../references/index.html#game-' +
      code.toLowerCase() + '">' + references.gameLabel(code) + '</a>').join('');
    // Keep editorial navigation outside both speakers' text.
    const topics = related ? '<div class="subjects">比較資料' + related + '</div>' : '';
    page.blocks += '<article id="turn-' + id + '" data-games="' + codes.join(' ') +
      '"><h3><a href="#turn-' + id + '">' + id + '</a>' +
      subject + '</h3>' + topics + render(body.join('\n')) + '</article>\n';
  }
  page.blocks += '</section>\n';
}
const html = read('scripts/conversations.html').replace(/%%(\w+)%%/g, (_, key) => page[key]);
for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert(html.includes('id="' + id + '"'), id);
await references?.buildReferences(turnCounts);
writeFileSync(dest + '/index.html', html);
console.log('Conversations:', chapters.size, 'chapters,', page.count, 'entries,', photos.size, 'images');
