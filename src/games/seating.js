export const positions = ['あなた', '下家', '対面', '上家'];

const unrestricted = () => ({ visibility: 'visible', playable: true, opponent: true });
const fourSeats = seats => Array.isArray(seats) && seats.length === positions.length;

// Seat 0 identifies the human's appearance. Only seats 1–3 select CPU players.
// Roster membership and unlocks are checked separately for new and saved games.
export function validLineup(ids, lookup) {
  return fourSeats(ids) && positions.every((_,i) => typeof ids[i] === 'string' && ids[i].length > 0)
    && new Set(ids.slice(1)).size === positions.length - 1
    && (!lookup || ids.every((id,i) => {
      const person = lookup(id);
      return person && (i === 0 || !person.avatarOnly);
    }));
}

export function seating(roster, availability = unrestricted) {
  const people = new Map(roster.map(person => [person.id, person]));

  // Progress may have changed since the preferences were saved. Resolve each
  // role once for this operation, leaving authored mode matches unrestricted.
  function plan(saved) {
    const players = [], opponents = new Set();
    for (const [id, person] of people) {
      const state = availability(id);
      if (state?.visibility !== 'visible') continue;
      if (state.playable === true) players.push(id);
      // Authored tables may invite an unreleased guest, but an avatar has
      // no CPU profile even if a script or an old grant requests that seat.
      if (!person.avatarOnly && state.opponent === true) opponents.add(id);
    }
    const fixed = positions.map(() => null);
    const picks = fourSeats(saved) ? saved : [players[0] ?? null];
    if (players.includes(picks[0])) fixed[0] = picks[0];
    for (let seat = 1; seat < picks.length; seat++) {
      const id = picks[seat];
      if (opponents.has(id) && !fixed.includes(id, 1)) fixed[seat] = id;
    }
    const ready = players.length > 0 && opponents.size >= positions.length - 1;
    return { fixed, players, opponents: [...opponents], ready };
  }

  function validSeats(saved) {
    return plan(saved).fixed;
  }

  // Preview and confirmation use the same swap, even if the avatar and one
  // opponent already share an ID. Clearing a seat never swaps random slots.
  function pickSeat(id, seat, seats) {
    if (!fourSeats(seats) || !Number.isInteger(seat) || seat < 0 || seat >= seats.length) return null;
    const next = [...seats];
    const previous = seat === 0 || id === null ? -1 : next.indexOf(id, 1);
    if (previous >= 0) next[previous] = next[seat];
    next[seat] = id;
    const { fixed, ready } = plan(next);
    return ready && fixed.every((pick, i) => pick === next[i]) ? fixed : null;
  }

  const canPick = (id, seat, seats) => pickSeat(id, seat, seats) !== null;

  // Reserve all fixed opponents, including those after a random slot.
  function drawSeats(saved, random = Math.random) {
    const { fixed, players, opponents, ready } = plan(saved);
    if (!ready) throw Error('No eligible lineup');
    for (const [seat, id] of fixed.entries()) {
      if (id !== null) continue;
      const pool = seat ? opponents.filter(p => !fixed.includes(p, 1)) : players;
      fixed[seat] = pool[Math.floor(random() * pool.length)];
      if (fixed[seat] === undefined) throw Error('Invalid seat draw');
    }
    return fixed;
  }
  return { validSeats, drawSeats, canPick, pickSeat };
}
