// Use only public, settled deltas. For two payers and two recipients the
// net balances do not tell us which seat paid which. Never invent a route.
export function transferPlan({ seats, wins, deposits, moreWinners }) {
  const paid = seats.filter(s => s.delta < 0);
  const received = seats.filter(s => s.delta > 0);
  const excess = seats.reduce((n,s) => n + s.delta, 0);
  if (!paid.length || !received.length || excess !== deposits || moreWinners ||
      seats.some(s => !Number.isSafeInteger(s.delta / 100))) return;
  // A deposit has already left its declarer's balance. Transfer it as one
  // whole award at the end instead of charging it to the losing seat.
  const winner = wins[0]?.winner;
  if (excess && (wins.length !== 1 || excess < 0 || excess % 1000 ||
      received.length !== 1 || received[0].id !== winner)) return;
  const route = wins.length <= 1 && (paid.length === 1 || received.length === 1)
    ? [paid, received].map(group => group.map(s => s.wind).join('・')).join(' → ') : '';
  const groups = [paid, received].map(group => group.map(s => ({
    id:s.id, units: (s.delta - (s.id === winner ? excess : 0)) / 100,
  })));
  return {
    route,
    balances(fraction) {
      if (fraction >= 1) return seats.map(s => s.after);
      const values = seats.map(s => s.before);
      // Round each share once. A sole counterparty moves their exact
      // sum. The two-tenpai split has two equal shares on either side.
      const [many, rest] = groups[0].length >= groups[1].length ? groups : groups.slice().reverse();
      let moved = 0;
      for (const {id, units} of many) {
        const amount = Math.sign(units) * Math.round(Math.abs(units) * fraction);
        values[id] += amount * 100;
        moved += amount;
      }
      for (const [i, seat] of rest.entries()) {
        const share = i === rest.length - 1 ? -moved : Math.sign(seat.units) * Math.round(Math.abs(seat.units) * fraction);
        values[seat.id] += share * 100;
        moved += share;
      }
      return values;
    },
  };
}

// The formatted total remains the accessible value. The count is purely
// visual, does not hold the Next button, and never changes the match state.
export function countBalances(scene, data, duration, format) {
  const plan = transferPlan(data);
  if (!plan) return;
  const cells = [...scene.querySelectorAll('.draw-account, .delta[data-seat]')].map(row => {
    const ledger = row.classList.contains('draw-account');
    const cell = row.querySelector(ledger ? 'small span' : '.payment-balance small');
    const text = cell.firstChild;
    const counter = document.createElement('span');
    counter.setAttribute('aria-hidden', 'true');
    cell.setAttribute('aria-label', cell.textContent);
    text.replaceWith(counter);
    return { id:Number(row.dataset.seat), counter, finish() {
      counter.replaceWith(text);
      cell.removeAttribute('aria-label');
    }, prefix: ledger ? ' → ' : '' };
  });
  scene.dataset.counting = '';
  let frame, done = false;
  const start = performance.now();
  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    delete scene.dataset.counting;
    for (const c of cells) c.finish();
  }
  function paint(now) {
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    const values = plan.balances(1 - (1 - t) ** 2);
    for (const c of cells) c.counter.textContent = c.prefix + format(values[c.id]);
    if (t < 1) frame = requestAnimationFrame(paint);
    else finish();
  }
  paint(start);
  return finish;
}
