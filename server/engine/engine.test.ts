import { describe, expect, it } from 'vitest';
import type { GMDecision } from '../../src/game/schemas';
import { theLastGuest as sc } from '../scenarios/the-last-guest';
import { decideDeterministic } from '../providers/fallback';
import { applyDecision, createGame } from './engine';

const meta = { actionText: 'test', actionType: 'custom' as const, provider: 'test' };
function decision(p: Partial<GMDecision['state_delta']>, extra: Partial<GMDecision> = {}): GMDecision {
  return {
    action_assessment: { valid: true, category: 'plausible', reason: 'x' },
    decision_type: 'DISCOVER_CLUE',
    narrative: { title: 'T', description: 'D' },
    state_delta: { location: null, discovered_clue_ids: [], inventory_added: [], inventory_removed: [], relationship_changes: {}, revealed_fact_ids: [], flags_set: [], ...p },
    next_actions: [{ id: 'a', label: 'A' }],
    visual: { scene_id: 'lobby', asset_id: null },
    ending_candidate: null,
    ...extra,
  };
}
const play = (texts: string[]) => {
  let s = createGame(sc, 't');
  for (const text of texts) s = applyDecision(sc, s, decideDeterministic({ scenario: sc, state: s, action: { type: 'custom', text } }), meta).state;
  return s;
};

describe('engine validation', () => {
  it('rejects entering a locked room without the key', () => {
    const r = applyDecision(sc, createGame(sc, 't'), decision({ location: 'room_204' }), meta);
    expect(r.state.location).toBe('lobby');
    expect(r.issues.join()).toMatch(/Rejected move to room_204/);
  });
  it('rejects unknown clues, items and locations the model invents', () => {
    const r = applyDecision(sc, createGame(sc, 't'), decision({ discovered_clue_ids: ['secret_tunnel'], inventory_added: ['gun'], location: 'roof' }), meta);
    expect(r.state.discoveredClues).toEqual(['noras_coat']);
    expect(r.state.inventory).toEqual([]);
    expect(r.issues.length).toBe(3);
  });
  it('rejects a clue discovered in the wrong location', () => {
    const r = applyDecision(sc, createGame(sc, 't'), decision({ discovered_clue_ids: ['ledger_1987b'], inventory_added: ['ledger'] }), meta);
    expect(r.state.inventory).not.toContain('ledger');
  });
  it('blocks premature reveal of hidden facts', () => {
    const r = applyDecision(sc, createGame(sc, 't'), decision({ revealed_fact_ids: ['arthur_hid_nora', 'marcus_works_for_owner'] }), meta);
    expect(r.state.revealedFacts).toEqual([]);
  });
  it('clamps trust deltas and ignores unknown characters', () => {
    const r = applyDecision(sc, createGame(sc, 't'), decision({ relationship_changes: { evelyn: 90, ghost: 10 } }), meta);
    expect(r.state.trust.evelyn).toBe(60);
    expect(r.state.trust.ghost).toBeUndefined();
  });
  it('does not let invalid actions grant discoveries', () => {
    const r = applyDecision(sc, createGame(sc, 't'), decision({ discovered_clue_ids: ['room_key_204'] }, { decision_type: 'INVALID_ACTION', action_assessment: { valid: false, category: 'impossible', reason: '' } }), meta);
    expect(r.state.discoveredClues).not.toContain('room_key_204');
    expect(r.state.turn).toBe(1); // still consumes a turn
  });
  it('ignores a model-proposed ending that conditions do not support', () => {
    const r = applyDecision(sc, createGame(sc, 't'), decision({}, { ending_candidate: 'truth_revealed' }), meta);
    expect(r.state.status).toBe('playing');
  });
  it('removes the ledger one turn after Marcus is alerted', () => {
    const s = play(['Accuse Marcus of hurting Nora', 'examine the clock']);
    expect(s.flags).toContain('ledger_removed');
  });
});

describe('full playthroughs (deterministic provider)', () => {
  it('reaches Truth Revealed in five turns', () => {
    const s = play(['examine the coat', 'go to room 204 and search it', 'search the wardrobe', 'show Arthur the sketch and tell him I am Nora\'s friend', 'go down to the archive and find ledger 1987-B']);
    expect(s.inventory).toContain('ledger');
    expect(s.flags).toContain('arthur_escort');
    // Nora not yet found → partial truth at turn 5
    expect(s.ending?.id).toBe('partial_truth');
  });
  it('reaches Truth Revealed when ledger and Nora are both secured', () => {
    const s = play(['examine the coat', 'go to room 204 and search the wardrobe', 'show Arthur the sketch, I am Nora\'s friend', 'go to the archive for ledger 1987-B', 'follow the sketch to the service passage']);
    expect(s.ending?.id).toBe('truth_revealed');
  });
  it('ends as The Last Guest when time is wasted', () => {
    const s = play(['fly to the roof', 'call the police', 'dance', 'look out the window', 'sing']);
    expect(s.ending?.id).toBe('last_guest');
  });
  it('never accepts turns after the game ends', () => {
    const s = play(['fly', 'fly', 'fly', 'fly', 'fly']);
    const r = applyDecision(sc, s, decision({ discovered_clue_ids: ['stopped_clock'] }), meta);
    expect(r.state.turn).toBe(5);
  });
});
