// This classification is also used by the authoring audit. Inspect a
// single text node, never the concatenated contents of a control.
export function textRole(node) {
  const el = node.parentElement;
  if (!el || !node.nodeValue?.trim()) return 'ignore';
  if (el.closest('[data-mode-content],script,style,template,noscript,#tile-atlas,.mj-tile,bm-word,canvas,textarea,[contenteditable="true"]')) return 'ignore';
  if (el.closest('select,option,optgroup')) return 'native';
  if (el.closest('svg') && !el.closest('text')) return 'ignore';
  const explicit = el.closest('[data-font]')?.dataset.font;
  if (explicit) return explicit;
  if (el.closest('.seat-name,.seat-label,.score-winner,.dialogue-speaker b,.player-info b') ||
      el.matches('.portrait-info h3')) return 'name';
  if (el.closest('.table-dialogue,.win-dialogue,.moon-quote q,.score-nameplate q,[data-quote],.sample-message,.guest-message,.turn-message,.dialogue-content,[data-loading-detail],[data-loading-stage],#boot-status,.table-caption')) return 'message';
  if (el.closest('.form-note,.seat-tip,.guide-entry p,.portrait-info p,.base-profile p,.picker-profile p,.switch-row small,.stat-help p,.dora-note,blockquote,.rule-table dd,.credits p,.guest-story')) return 'prose';
  // Instructions, error messages and explanatory sentences in panels.
  if (el.closest('p,li,small,dd,.stat-body section,[role="status"]') && /[。、？！]/u.test(node.nodeValue) &&
      !el.closest('button,[data-cmd]')) return 'prose';
  return 'ui';
}
