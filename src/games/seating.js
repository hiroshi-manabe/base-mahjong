export const positions = ['あなた', '下家', '対面', '上家'];
const sanmaPositions = ['あなた', '下家', '上家'];
export const seatPositions = seats => seats.length === 3 ? sanmaPositions : positions;

const unrestricted = () => ({ visibility: 'visible', playable: true, opponent: true });
const hasSeats = (seats, count = seats?.length) =>
  (count === 4 || count === 3) && Array.isArray(seats) && seats.length === count;

// Seat 0 identifies the human's appearance. Other seats select CPU players.
// Roster membership and unlocks are checked separately for new and saved games.
export function validLineup(ids, lookup, count = 4) {
  if (!hasSeats(ids, count) || new Set(ids.slice(1)).size !== count - 1) return false;
  for (const [seat, id] of ids.entries()) {
    if (typeof id !== 'string' || !id) return false;
    if (!lookup) continue;
    const person = lookup(id);
    if (!person || (seat !== 0 && person.avatarOnly)) return false;
  }
  return true;
}

export function seating(roster, availability = unrestricted) {
  const people = new Map(roster.map(person => [person.id, person]));

  // Progress may have changed since the preferences were saved. Resolve each
  // role once for this operation, leaving authored mode matches unrestricted.
  function plan(saved, count) {
    const players = [], opponents = new Set();
    for (const [id, person] of people) {
      const state = availability(id);
      if (state?.visibility !== 'visible') continue;
      if (state.playable === true) players.push(id);
      // Authored tables may invite an unreleased guest, but an avatar has
      // no CPU profile even if a script or an old grant requests that seat.
      if (!person.avatarOnly && state.opponent === true) opponents.add(id);
    }
    const fixed = Array(count).fill(null);
    const picks = hasSeats(saved, count) ? saved : [players[0] ?? null];
    if (players.includes(picks[0])) fixed[0] = picks[0];
    for (let seat = 1; seat < picks.length; seat++) {
      const id = picks[seat];
      if (opponents.has(id) && !fixed.includes(id, 1)) fixed[seat] = id;
    }
    const ready = players.length > 0 && opponents.size >= count - 1;
    return { fixed, players, opponents: [...opponents], ready };
  }

  // Only the selected format determines how many seats to recover from storage.
  function validSeats(saved, count = 4) {
    return plan(saved, count === 3 ? 3 : 4).fixed;
  }

  // Preview and confirmation use the same swap, even if the avatar and one
  // opponent already share an ID. Clearing a seat never swaps random slots.
  function pickSeat(id, seat, seats) {
    if (!hasSeats(seats) || !Number.isInteger(seat) || seat < 0 || seat >= seats.length) return null;
    const next = [...seats];
    const previous = seat === 0 || id === null ? -1 : next.indexOf(id, 1);
    if (previous >= 0) next[previous] = next[seat];
    next[seat] = id;
    const { fixed, ready } = plan(next, next.length);
    return ready && fixed.every((pick, i) => pick === next[i]) ? fixed : null;
  }

  const canPick = (id, seat, seats) => pickSeat(id, seat, seats) !== null;

  // Reserve all fixed opponents, including those after a random slot.
  function drawSeats(saved, random = Math.random) {
    const { fixed, players, opponents, ready } = plan(saved, hasSeats(saved, 3) ? 3 : 4);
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

// Layout, projection and artwork use the four edges of a square. Commands,
// score keys and inspectors always retain the engine's dense player IDs.
// Standalone effects can receive a physical edge without a match roster.
export const tableSeat = (players, id) => players?.length === 3 && id === 2 ? 3 : id;
