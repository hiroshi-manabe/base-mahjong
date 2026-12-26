import assert from 'node:assert/strict';
import test from 'node:test';
import { validateFonts } from '../src/games/ui-font-options.js';

function check(fonts) {
  validateFonts(fonts, (value, path, keys) => {
    assert.equal(path, 'ui.fonts');
    assert(Object.keys(value).every(key => keys.includes(key)), path);
  }, key => assert.fail(key));
}

test('font roles accept bundled files and explicit HTTPS font files', () => {
  check({});
  check({
    name: './fonts/reading.woff2', message: './Noto-Sans.v2.woff',
    prose: 'https://fonts.example.org/a.woff2?v=1', ui: './title.woff2',
  });
  assert.throws(() => check({ table: './a.woff' }), /ui.fonts/);
});

test('font sources exclude external stylesheets, credentials and path traversal', () => {
  for (const source of [
    null, 7, {}, [], '', 'fonts/file.woff2', '../file.woff2', './fonts/../file.woff',
    './.private.woff', './a.zip', 'url("./font.woff")', 'data:font/woff2;base64,AA',
    '//example.org/font.woff', 'http://example.org/file.woff2', 'https:///file.woff',
    'https://user:pass@example.org/file.woff', 'https://example.org/style.css?name=font.woff2',
    'https://example.org/font.woff#fragment', 'https://example.org/a.woff2\n',
  ]) assert.throws(() => check({ prose: source }), /ui.fonts.prose/);
});
