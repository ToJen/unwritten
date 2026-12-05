import type { Cond, Req, Scenario } from '../scenarios/types';
import type { GMDecision } from '../../src/game/schemas';
import type { GameState, HistoryEntry, PublicView } from '../../src/game/types';

export const TRUST_DELTA_LIMIT = 20;

/* ------------------------------------------------------------------ */
/* Requirements                                                        */
/* ------------------------------------------------------------------ */

export function checkCond(c: Cond, s: GameState): boolean {
  if ('item' in c) return s.inventory.includes(c.item);
  if ('clue' in c) return s.discoveredClues.includes(c.clue);
  if ('fact' in c) return s.revealedFacts.includes(c.fact);
  if ('flag' in c) return s.flags.includes(c.flag);
  if ('notFlag' in c) return !s.flags.includes(c.notFlag);
  if ('location' in c) return s.location === c.location;
  if ('trust' in c) return (s.trust[c.trust.char] ?? 0) >= c.trust.gte;
  return false;
}

export function checkReq(req: Req | undefined, s: GameState): boolean {
  if (!req) return true;
  if (req.all && !req.all.every((c) => checkCondOrReq(c, s))) return false;
  if (req.any && req.any.length > 0 && !req.any.some((c) => checkCondOrReq(c, s))) return false;
  return true;
}

// Allow nested {all:[...]} inside any-lists.
function checkCondOrReq(c: Cond | Req, s: GameState): boolean {
  if ('all' in c || 'any' in c) return checkReq(c as Req, s);
  return checkCond(c as Cond, s);
}

/* ------------------------------------------------------------------ */
/* Creation                                                            */
/* ------------------------------------------------------------------ */

export function createGame(sc: Scenario, sessionId: string): GameState {
  const loc = sc.locations.find((l) => l.id === sc.startLocation)!;
  const now = Date.now();
  return {
    sessionId,
    scenarioId: sc.id,
    turn: 0,
    maxTurns: sc.maxTurns,
    location: sc.startLocation,
    objective: sc.objective,
    discoveredClues: [...sc.initialClues],
    inventory: [...sc.initialInventory],
    trust: Object.fromEntries(sc.characters.map((c) => [c.id, c.initialTrust])),
    revealedFacts: [],
    flags: [],
    pendingLedgerRemovalTurn: null,
    history: [],
    availableActions: sc.openingActions,
    scene: { title: sc.openingTitle, description: sc.openingNarrative, asset: loc.asset, sceneId: loc.id },
    status: 'playing',
    ending: null,
    createdAt: now,
    updatedAt: now,
    version: 0,
  };
}

/* ------------------------------------------------------------------ */
/* Accessibility helpers                                               */
/* ------------------------------------------------------------------ */

export function isLocationKnown(sc: Scenario, s: GameState, id: string) {
  const l = sc.locations.find((x) => x.id === id);
  return !!l && checkReq(l.known, s);
}
export function isLocationAccessible(sc: Scenario, s: GameState, id: string) {
  const l = sc.locations.find((x) => x.id === id);
  return !!l && checkReq(l.known, s) && checkReq(l.access, s);
}

/** Items can only appear via a legitimate source. */
function itemSourceOk(sc: Scenario, s: GameState, itemId: string, newClues: string[]): boolean {
  const fromClue = sc.clues.find((c) => c.grantsItem === itemId);
  if (fromClue) return newClues.includes(fromClue.id) || s.discoveredClues.includes(fromClue.id);
  if (itemId === 'master_key') return (s.trust.arthur ?? 0) >= 70;
  if (itemId === 'register_page') return s.discoveredClues.includes('torn_register') && ((s.trust.evelyn ?? 0) >= 55 || s.flags.includes('evelyn_ally'));
  return false;
}

/* ------------------------------------------------------------------ */
/* Validation + application                                            */
/* ------------------------------------------------------------------ */

export interface ApplyResult {
  state: GameState;
  issues: string[];
  applied: string[];
  extraNarrative: string[];
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

export function applyDecision(
  sc: Scenario,
  prev: GameState,
  d: GMDecision,
  meta: { actionText: string; actionType: 'suggested' | 'custom'; provider: string },
): ApplyResult {
  const s = clone(prev);
  const issues: string[] = [];
  const applied: string[] = [];
  const extra: string[] = [];
  const delta = d.state_delta;
  const invalid = !d.action_assessment.valid || d.decision_type === 'INVALID_ACTION';

  if (s.status !== 'playing') {
    return { state: prev, issues: ['Game already ended; no changes applied.'], applied, extraNarrative: extra };
  }

  // 1. Location
  if (delta.location && delta.location !== s.location) {
    const loc = sc.locations.find((l) => l.id === delta.location);
    if (invalid) issues.push(`Ignored move to ${delta.location}: action judged invalid.`);
    else if (!loc) issues.push(`Rejected move: unknown location "${delta.location}".`);
    else if (!isLocationKnown(sc, s, loc.id)) issues.push(`Rejected move: player does not know about ${loc.id}.`);
    else if (!checkReq(loc.access, s)) issues.push(`Rejected move to ${loc.id}: ${loc.lockedReason ?? 'locked'}.`);
    else {
      s.location = loc.id;
      applied.push(`Moved to ${loc.name}`);
    }
  }

  // 2. Trust
  for (const [char, raw] of Object.entries(delta.relationship_changes ?? {})) {
    const c = sc.characters.find((x) => x.id === char);
    if (!c) {
      issues.push(`Rejected trust change for unknown character "${char}".`);
      continue;
    }
    let v = Math.round(raw);
    if (Math.abs(v) > TRUST_DELTA_LIMIT) {
      issues.push(`Clamped ${char} trust change ${v} to ±${TRUST_DELTA_LIMIT}.`);
      v = Math.sign(v) * TRUST_DELTA_LIMIT;
    }
    if (v === 0) continue;
    s.trust[char] = Math.max(0, Math.min(100, (s.trust[char] ?? 0) + v));
    applied.push(`${c.name} trust ${v > 0 ? '+' : ''}${v}`);
  }

  // 3. Flags
  for (const f of delta.flags_set ?? []) {
    const def = sc.flags.find((x) => x.id === f);
    if (!def) issues.push(`Rejected unknown flag "${f}".`);
    else if (s.flags.includes(f)) continue;
    else if (f !== 'marcus_alerted' && invalid) issues.push(`Ignored flag ${f}: action invalid.`);
    else if (!checkReq(def.requires, s)) issues.push(`Rejected flag ${f}: requirements not met.`);
    else {
      s.flags.push(f);
      applied.push(`Flag: ${f}`);
    }
  }
  // Engine-derived flag
  if (s.location === 'service_passage' && !s.flags.includes('found_nora')) {
    s.flags.push('found_nora');
    applied.push('Flag: found_nora');
  }

  // 4. Clues
  const newClues: string[] = [];
  for (const id of delta.discovered_clue_ids ?? []) {
    const clue = sc.clues.find((c) => c.id === id);
    if (!clue) issues.push(`Rejected unknown clue "${id}".`);
    else if (s.discoveredClues.includes(id)) issues.push(`Clue ${id} already discovered.`);
    else if (invalid) issues.push(`Ignored clue ${id}: action invalid.`);
    else if (!clue.locations.includes(s.location)) issues.push(`Rejected clue ${id}: not discoverable at ${s.location}.`);
    else if (!checkReq(clue.requires, s)) issues.push(`Rejected clue ${id}: prerequisites not met.`);
    else {
      s.discoveredClues.push(id);
      newClues.push(id);
      applied.push(`Clue: ${clue.name}`);
      if (clue.grantsItem && !s.inventory.includes(clue.grantsItem)) {
        s.inventory.push(clue.grantsItem);
        applied.push(`Item: ${sc.items.find((i) => i.id === clue.grantsItem)?.name}`);
      }
      if (clue.revealsFact && !s.revealedFacts.includes(clue.revealsFact) && checkReq(sc.facts.find((f) => f.id === clue.revealsFact)?.requires, s)) {
        s.revealedFacts.push(clue.revealsFact);
        applied.push(`Fact: ${clue.revealsFact}`);
      }
    }
  }

  // 5. Inventory
  for (const id of delta.inventory_added ?? []) {
    const item = sc.items.find((i) => i.id === id);
    if (s.inventory.includes(id)) continue; // already granted via clue
    if (!item) issues.push(`Rejected unknown item "${id}".`);
    else if (invalid) issues.push(`Ignored item ${id}: action invalid.`);
    else if (!itemSourceOk(sc, s, id, newClues)) issues.push(`Rejected item ${id}: no legitimate source.`);
    else {
      s.inventory.push(id);
      applied.push(`Item: ${item.name}`);
    }
  }
  for (const id of delta.inventory_removed ?? []) {
    if (!s.inventory.includes(id)) issues.push(`Rejected removal of ${id}: not held.`);
    else {
      s.inventory = s.inventory.filter((x) => x !== id);
      applied.push(`Removed item: ${id}`);
    }
  }

  // 6. Facts
  for (const id of delta.revealed_fact_ids ?? []) {
    const fact = sc.facts.find((f) => f.id === id);
    if (!fact) issues.push(`Rejected unknown fact "${id}".`);
    else if (s.revealedFacts.includes(id)) continue;
    else if (!checkReq(fact.requires, s)) issues.push(`Rejected premature reveal of fact ${id}.`);
    else {
      s.revealedFacts.push(id);
      applied.push(`Fact: ${id}`);
    }
  }
  if (s.flags.includes('found_nora') && !s.revealedFacts.includes('nora_found')) s.revealedFacts.push('nora_found');

  // 7. Advance turn + world clock (Marcus and the ledger)
  s.turn += 1;
  if (s.flags.includes('marcus_alerted') && s.pendingLedgerRemovalTurn === null && !s.inventory.includes('ledger') && !s.flags.includes('ledger_removed')) {
    s.pendingLedgerRemovalTurn = s.turn + 1;
    extra.push('Marcus slips away from the lobby. He is moving with purpose now.');
  }
  if (s.pendingLedgerRemovalTurn !== null && s.turn >= s.pendingLedgerRemovalTurn && !s.inventory.includes('ledger') && !s.flags.includes('ledger_removed')) {
    s.flags.push('ledger_removed');
    s.pendingLedgerRemovalTurn = null;
    applied.push('World: Marcus removed the ledger from the archive');
    extra.push('Somewhere below you, an iron door slams. When the echo fades, the hotel feels emptier.');
  }

  // 8. Ending
  const truth = sc.endings.find((e) => e.id === 'truth_revealed')!;
  let endingId: string | null = null;
  if (checkReq(truth.condition, s)) endingId = 'truth_revealed';
  else if (s.turn >= s.maxTurns) {
    endingId = sc.endings.find((e) => checkReq(e.condition, s) && e.condition)?.id ?? 'last_guest';
  }
  if (d.ending_candidate && d.ending_candidate !== endingId) {
    issues.push(`Model proposed ending "${d.ending_candidate}" but conditions give "${endingId ?? 'none (game continues)'}".`);
  }

  // 9. Scene + history
  const scene = resolveScene(sc, s, d, newClues);
  const description = [d.narrative.description, ...extra].join(' ');
  s.scene = { title: d.narrative.title, description, asset: scene.asset, sceneId: scene.sceneId };
  const entry: HistoryEntry = {
    turn: s.turn,
    action: meta.actionText,
    actionType: meta.actionType,
    title: d.narrative.title,
    description,
    decisionType: d.decision_type,
    category: d.action_assessment.category,
    valid: d.action_assessment.valid,
    provider: meta.provider,
    changes: applied.filter((a) => !a.startsWith('Flag:') && !a.startsWith('Fact:')),
  };
  s.history.push(entry);
  s.availableActions = sanitizeActions(sc, s, d.next_actions);

  if (endingId) {
    const e = sc.endings.find((x) => x.id === endingId)!;
    s.status = 'ended';
    s.ending = { id: e.id, title: e.title, summary: e.summary, narrative: endingNarrative(sc, s, e.id), asset: e.asset };
    s.availableActions = [];
  }
  s.updatedAt = Date.now();
  s.version += 1;
  return { state: s, issues, applied, extraNarrative: extra };
}

/* ------------------------------------------------------------------ */
/* Visual asset resolver                                               */
/* ------------------------------------------------------------------ */

const CHAR_ASSETS: Record<string, string> = {
  evelyn: '/assets/characters/evelyn.jpg',
  marcus: '/assets/characters/marcus.jpg',
  arthur: '/assets/characters/arthur.jpg',
};
const KNOWN_ASSETS = new Set<string>([
  ...Object.values(CHAR_ASSETS),
  '/assets/clues/coat-key.jpg', '/assets/clues/clock.jpg', '/assets/clues/ledger.jpg', '/assets/clues/briefcase.jpg',
]);

export function resolveScene(sc: Scenario, s: GameState, d: GMDecision, newClues: string[]) {
  const loc = sc.locations.find((l) => l.id === s.location)!;
  // 1. A newly discovered clue with a close-up wins.
  for (const id of newClues) {
    const a = sc.clues.find((c) => c.id === id)?.asset;
    if (a) return { asset: a, sceneId: s.location };
  }
  // 2. An explicit known asset id from the model.
  const proposed = d.visual.asset_id ?? '';
  const byId = [...KNOWN_ASSETS].find((p) => proposed && p.includes(proposed.replace(/_/g, '-')));
  if (byId && !newClues.length && d.decision_type !== 'MOVE_LOCATION') return { asset: byId, sceneId: s.location };
  // 3. Character-centred decisions show the character.
  if (['DEVELOP_CHARACTER', 'CHANGE_RELATIONSHIP', 'REVEAL_INFORMATION', 'ESCALATE_CONFLICT', 'REDUCE_CONFLICT'].includes(d.decision_type)) {
    const text = `${d.narrative.title} ${d.narrative.description}`.toLowerCase();
    const who = sc.characters.find((c) => text.includes(c.name.split(' ')[0].toLowerCase()));
    if (who && s.location !== 'room_204' && s.location !== 'service_passage') return { asset: CHAR_ASSETS[who.id], sceneId: s.location };
  }
  return { asset: loc.asset, sceneId: loc.id };
}

/* ------------------------------------------------------------------ */
/* Next actions                                                        */
/* ------------------------------------------------------------------ */

export function defaultSuggestions(sc: Scenario, s: GameState): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = [];
  const has = (c: string) => s.discoveredClues.includes(c);
  const push = (id: string, label: string) => out.push({ id, label });
  if (!has('room_key_204')) push('examine_coat', 'Examine Nora\'s coat closely');
  if (has('room_key_204') && !has('noras_notebook')) push('search_room_204', 'Unlock Room 204 and search it');
  if (has('noras_notebook') && !has('dumbwaiter_sketch')) push('search_wardrobe', 'Search the wardrobe in Room 204');
  if (has('dumbwaiter_sketch') && !s.flags.includes('found_nora')) push('go_service_passage', 'Follow the sketch to the service passage');
  if (!s.flags.includes('arthur_escort')) push('talk_arthur', 'Find the caretaker and tell him you are Nora\'s friend');
  if (s.flags.includes('arthur_escort') && !s.inventory.includes('ledger') && !s.flags.includes('ledger_removed')) push('search_archive', 'Go down to the archive with Arthur and find ledger 1987-B');
  if (!has('stopped_clock')) push('examine_clock', 'Examine the stopped clock');
  if (!has('marcus_briefcase')) push('approach_marcus', 'Approach Marcus and ask why he is really here');
  if (!has('torn_register')) push('check_register', 'Inspect the guest register');
  push('question_evelyn', 'Press Evelyn for the truth');
  return out;
}

function sanitizeActions(sc: Scenario, s: GameState, proposed: { id: string; label: string }[]) {
  const seen = new Set<string>();
  const out: { id: string; label: string }[] = [];
  for (const a of proposed) {
    const label = a.label.trim().slice(0, 90);
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    out.push({ id: a.id.replace(/[^a-z0-9_]/gi, '_').slice(0, 64) || `act_${out.length}`, label });
    if (out.length === 3) break;
  }
  for (const a of defaultSuggestions(sc, s)) {
    if (out.length >= 3) break;
    if (!out.some((o) => o.id === a.id)) out.push(a);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Endings                                                             */
/* ------------------------------------------------------------------ */

function endingNarrative(sc: Scenario, s: GameState, id: string): string {
  const hasLedger = s.inventory.includes('ledger');
  const found = s.flags.includes('found_nora');
  const marcusExposed = s.revealedFacts.includes('marcus_works_for_owner');
  if (id === 'truth_revealed') {
    return `Behind the laundry, in lantern light, Nora looks up — exhausted, alive. She cut the power at 11:47 to escape Marcus Reed, and Arthur hid her. With ledger 1987-B in your hands, the Vesper's ghost guests have names, dates and a signature: J. Graves. ${marcusExposed ? 'Marcus is waiting in the lobby when dawn comes, his letter of instruction already exposed.' : 'When the road opens, Marcus leaves alone, empty-handed.'} The storm breaks. You walk out together.`;
  }
  if (id === 'partial_truth') {
    if (found && !hasLedger) return `You found Nora alive in the service passage — but ${s.flags.includes('ledger_removed') ? 'Marcus reached the archive first' : 'the ledger never left its shelf in your hands'}. At dawn a car leaves with the only proof. Nora is safe. The Vesper's books stay closed.`;
    if (hasLedger && !found) return 'You hold ledger 1987-B — hundreds of guests who never existed. But Nora never reappears that night. You leave at dawn with the evidence and an empty passenger seat, hoping the ledger is enough to bring her home.';
    return 'You learned what the Vesper hides — the ghost guests, the courier sent to bury them. But knowing is not proving, and Nora remains hidden somewhere in the walls. At dawn, the hotel goes back to pretending.';
  }
  return 'The clock never restarts. At first light Marcus Reed drives away with a leather ledger on the passenger seat. Evelyn hangs a different coat on the hook. The register says no one checked in. Somewhere in the walls of the Vesper, someone waits for a friend who did not find her in time.';
}

export function missedHints(sc: Scenario, s: GameState): string[] {
  const hints: string[] = [];
  if (!s.discoveredClues.includes('room_key_204')) hints.push('Nora\'s coat held more than lining.');
  if (!s.discoveredClues.includes('dumbwaiter_sketch')) hints.push('Nora left directions for someone who would come looking.');
  if (!s.flags.includes('arthur_escort')) hints.push('The caretaker knows every door — and who is behind them.');
  if (!s.inventory.includes('ledger')) hints.push('A ledger in the basement was the only proof that could leave with you.');
  if (!s.discoveredClues.includes('marcus_briefcase')) hints.push('Marcus never let go of his briefcase. Something inside mattered.');
  return hints.slice(0, 3);
}

/* ------------------------------------------------------------------ */
/* Public view                                                         */
/* ------------------------------------------------------------------ */

export function toPublicView(sc: Scenario, s: GameState): PublicView {
  const loc = sc.locations.find((l) => l.id === s.location)!;
  return {
    state: s,
    scenario: { id: sc.id, title: sc.title, premise: sc.premise, objective: sc.objective, setting: sc.setting },
    location: { id: loc.id, name: loc.name, description: loc.description, asset: loc.asset },
    knownLocations: sc.locations
      .filter((l) => checkReq(l.known, s))
      .map((l) => ({ id: l.id, name: l.name, accessible: checkReq(l.access, s), current: l.id === s.location })),
    clues: s.discoveredClues.map((id) => sc.clues.find((c) => c.id === id)!).map((c) => ({ id: c.id, name: c.name, description: c.description, asset: c.asset })),
    items: s.inventory.map((id) => sc.items.find((i) => i.id === id)!).map((i) => ({ id: i.id, name: i.name, description: i.description, asset: i.asset })),
    facts: s.revealedFacts.map((id) => sc.facts.find((f) => f.id === id)!).map((f) => ({ id: f.id, text: f.text })),
    characters: sc.characters.map((c) => ({ id: c.id, name: c.name, role: c.role, bio: c.publicBio, portrait: c.portrait, trust: s.trust[c.id] ?? 0 })),
    missed: s.status === 'ended' ? missedHints(sc, s) : undefined,
  };
}
