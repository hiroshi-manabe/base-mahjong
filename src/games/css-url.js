// Relative URLs in custom properties resolve against the consuming stylesheet,
// which can live in assets/ even when the page and game data are one level up.
export const cssURL = path => 'url("' + new URL(import.meta.env.BASE_URL + path, document.baseURI).href + '")';
