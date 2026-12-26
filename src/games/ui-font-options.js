// Only local font files and direct HTTPS font URLs can be declared.
// A stylesheet, a data URL or a font-family expression is not a font file.
function validSource(value) {
  if (typeof value !== 'string') return false;
  if (/^\.\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.woff2?$/i.test(value)) return true;
  if (!/^https:\/\/[^/]/.test(value) || /[\s\\#<>"'\u0000-\u001f]/.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password && /\.woff2?$/i.test(url.pathname);
  } catch {
    return false;
  }
}

export function validateFonts(fonts, fields, fail) {
  fields(fonts, 'ui.fonts', ['ui', 'message', 'prose', 'name']);
  for (const [role, source] of Object.entries(fonts)) {
    if (!validSource(source)) fail('ui.fonts.' + role);
  }
}
