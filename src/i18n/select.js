// Also embedded in the bootstrap before the game or its assets are loaded.
export function selectLanguage(settings, requested, preferred, browser) {
  if (!settings) return 'ja';
  const has = id => !!id && Object.hasOwn(settings.supported,id);
  if (has(requested)) return requested;
  if (has(preferred)) return preferred;
  if (settings.detect) for (const tag of browser ?? []) {
    if (has(tag)) return tag;
    try {
      const loc = new Intl.Locale(tag);
      const script = loc.maximize().script;
      if (has(loc.language+'-'+script)) return loc.language+'-'+script;
      if (has(loc.language)) return loc.language;
    } catch { /* Ignore unrecognized browser preferences. */ }
  }
  return settings.default;
}
