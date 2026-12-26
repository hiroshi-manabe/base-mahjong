import { formatDefinition } from './formats.js';
// The worker build of this module only contains roster and CPU data.
import { games } from './registry.js';
import { policyFallbacks } from '../engine/cpu-options.js';
export const lineups = Object.fromEntries(Object.entries(games).map(([id, g]) => [id, g.players]));
export const fallbackByPolicy = Object.fromEntries(Object.entries(games).map(([id,g])=>[id,policyFallbacks(g)]));
export const formatGames = Object.fromEntries(Object.entries(games).map(([id,g])=>[id,formatDefinition(g)]));
