// The registered cast stays intact for match workers, old records and resumes.
// Only the book and the choice of seats for a new match consult these flags.
export function playerAccess(person, grants = {}) {
  const initial = person.availability ?? {};
  const open = (initial.visibility ?? 'visible') === 'visible';
  const visible = open || grants.visible === true;
  return Object.freeze({
    visibility: visible ? 'visible' : initial.visibility,
    playable: visible && ((initial.playable ?? open) || grants.playable === true),
    opponent: !person.avatarOnly && visible && ((initial.opponent ?? open) || grants.opponent === true),
    hint: initial.hint ?? '',
  });
}

export const modeKey = (game, id) => game.prefix + 'mode.' + id;

// Each mode records only its own permanent grants, in the same write as its
// result receipt. Unioning those grants avoids a second, fallible save and
// prevents two modes from overwriting one another's rewards.
function grantsFrom(game, storage, except) {
  const grants = new Map();
  if (!storage) return grants;
  for (const id of game.grantModeIds ?? game.modes?.map(mode=>mode.id) ?? []) {
    if (id === except) continue;
    let saved;
    try { saved = JSON.parse(storage.getItem(modeKey(game,id))); }
    catch { continue; } // An unreadable mode should not block free play.
    if (saved?.version !== 1) continue;
    for (const [id,flags] of Object.entries(saved.roster?.grants ?? {})) {
      if (flags?.visible !== true) continue;
      const current = grants.get(id) ?? {visible:true};
      if (flags.playable === true) current.playable = true;
      if (flags.opponent === true) current.opponent = true;
      grants.set(id,current);
    }
  }
  return grants;
}

export function freeRoster(game, storage) {
  const grants = grantsFrom(game,storage);
  const players = new Map(game.players.map(p=>[p.id,playerAccess(p,grants.get(p.id))]));
  return id => players.get(id);
}

export function modeRoster(game, storage, modeId, saved, legacy) {
  const people = new Map(game.players.map(p=>[p.id,p]));
  // The host may open each mode on startup just to recover recent records.
  // Consult other saves only when a mode actually asks for a character.
  let shared;
  const party = new Set((saved?.party ?? []).filter(id=>people.has(id)));
  const own = new Map(Object.entries(saved?.grants ?? {}));
  function check(id) {
    if (!people.has(id)) throw Error('Unknown character '+id);
    return id;
  }
  function grant(id, role) {
    check(id);
    if (role === 'opponent' && people.get(id).avatarOnly) throw Error('Avatar cannot be an opponent');
    const flags = {...own.get(id),visible:true};
    if (role === 'playable' || role === 'both') flags.playable = true;
    if (!people.get(id).avatarOnly && (role === 'opponent' || role === 'both')) flags.opponent = true;
    own.set(id,flags);
  }
  const roster = Object.freeze({
    legacy,
    get(id) {
      shared ??= grantsFrom(game,storage,modeId);
      return playerAccess(people.get(check(id)),{...shared.get(id),...own.get(id)});
    },
    reveal(id) { grant(id); },
    unlock(id,role = 'both') {
      if (!['playable','opponent','both'].includes(role)) throw Error('Unknown roster role '+role);
      grant(id,role);
    },
    has(id) { return party.has(check(id)); },
    get party() { return Object.freeze([...party]); },
    recruit(id) { party.add(check(id)); },
    dismiss(id) { party.delete(check(id)); },
    clearParty() { party.clear(); },
  });
  return {roster,snapshot:()=>({grants:Object.fromEntries(own),party:[...party]})};
}
