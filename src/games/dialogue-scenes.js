import { bonusCount, bonusTile, bonusTiles } from '../dora.js';

const face = tile => tile.replace('0', '5');

// A line describes a public action, never a player's concealed hand, legal
// replies, CPU policy, or the presence of a decision timer.
function discardScene({ players, event, dora, rules, remaining }, script, random) {
  const speaker = players[event.player];
  const last = speaker.discards.slice(-4);
  if (bonusCount(event.tile, bonusTiles({ dora, rules }))) {
    if (speaker.riichi) return random() < .25 ? 'lockedDora' : undefined;
    return last.at(-1)?.tsumogiri && script.drawnDora ? 'drawnDora' : 'dora';
  }
  if (speaker.riichi || remaining === 0) return;
  // A streak includes called discards and triggers exactly once, on the third.
  const third = test => last.length >= 3 && last.slice(-3).every(test) && (last.length === 3 || !test(last[0]));
  if (script.repeat && third(d => face(d.tile) === face(event.tile))) return 'repeat';
  // When facing riichi, the apparent stall could equally be deliberate defence.
  if (players.some(p => p?.riichi)) return;
  if (third(d => d.tsumogiri)) return 'stall';
  if (random() < .075) return 'idle';
}

function kanScene({ players, pending, event }) {
  // Sanma offers a claim before updating the meld. The four-player rack
  // already shows the change. An added kan can be anywhere in the row.
  if (pending?.type === 'kan') return pending.kind;
  const melds = players[event.player].melds || [];
  if (event.tile && melds.some(m => m.added && m.tiles.at(-1) === event.tile)) return 'kakan';
  const meld = melds.at(-1);
  if (meld?.kind !== 'kan' || meld.added) return;
  return meld.concealed ? 'ankan' : 'daiminkan';
}

// Action and speaker are separate. An opponent can react to the human,
// including when they both wear the same avatar.
export function reactionFor(state, lines, random = Math.random) {
  const { players, event, dora, rules } = state;
  const actor = event.player;
  const player = players[actor];
  const say = (id, trigger) => {
    const guest = players[id];
    if (id > 0 && guest && lines[guest.characterId]?.[trigger]?.length) return { player: id, trigger };
  };
  if (event.type === 'dora') {
    // Only the newly revealed indicator matters. Old bonuses, ura dora
    // and red fives alone cannot trigger this reaction.
    const bonus = bonusTile(event.tile, rules);
    const owners = players.filter(p => p?.melds?.some(m => m.tiles.some(t => face(t) === bonus)));
    if (owners.length) {
      for (const p of [...owners, ...players]) {
        const response = say(p?.id, 'kanDora');
        if (response) return response;
      }
    }
    return;
  }
  if (!player) return;
  switch (event.type) {
    case 'riichi': {
      const other = players.findIndex((p, id) => id !== actor && p?.riichi);
      if (other < 0) return say(actor, 'riichi');
      return say(actor, 'chase') ?? say(other, 'chased') ?? say(actor, 'riichi');
    }
    case 'chi':
      return say(actor, 'call');
    case 'pon': {
      const meld = player.melds?.at(-1);
      if (meld?.kind === 'pon') {
        if (bonusTiles({ dora, rules }).includes(face(meld.tiles[0]))) {
          return say(actor, 'doraPon') ?? say(meld.from, 'doraTaken') ?? say(actor, 'call');
        }
        if (meld.tiles.some(t => t[1] === '0')) return say(actor, 'redPon') ?? say(actor, 'call');
      }
      return say(actor, 'call');
    }
    case 'kan':
      // A generic calling line might credit another player for the tile.
      return say(actor, kanScene(state));
    case 'nuki':
      if (players.length === 3 && player.north >= 3) return say(actor, 'north');
      return;
    case 'discard': {
      const script = lines[player.characterId];
      if (actor && script) return say(actor, discardScene(state, script, random));
    }
  }
}

// A discard and its resolution share one opportunity. Wait for the next
// public event without waiting on a clock or looking at the available actions.
// A ron (including a robbed kan or North) never commits a pending remark.
export function resolvedReaction(previous, current, lines, random = Math.random) {
  if (current.phase !== 'playing') return;
  const type = current.event.type;
  if (type === 'pon' || type === 'chi') return reactionFor(current, lines, random);
  if (type === 'dora') {
    const bonus = reactionFor(current, lines, random);
    if (bonus) return bonus;
  } else if (type !== 'draw') return;

  if (!previous) return;
  const action = previous.event;
  if (action.type === 'nuki') {
    // The public extraction count increases only after all opponents pass.
    return reactionFor({ ...current, event: action }, lines, random);
  }
  if (action.type === 'kan' || action.type === 'discard' || action.type === 'riichi')
    return reactionFor(previous, lines, random);
}
