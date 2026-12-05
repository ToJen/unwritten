import { DECISION_TYPES, ACTION_CATEGORIES } from '../../src/game/schemas';
import { checkReq, isLocationAccessible, isLocationKnown } from '../engine/engine';
import type { GMInput } from './types';

/** System prompt shared by every model-backed provider (stable → cacheable). */
export const GM_SYSTEM = `You are the game master of UNWRITTEN, a cinematic turn-based mystery game.
You do not write free-form stories. You adjudicate ONE player action against an authoritative world state and return a single JSON decision.

How to decide:
- Judge the action honestly: plausible, impossible, ineffective, clever or risky. Do not grant requests just because the player asked. Every action consumes a turn, even failures.
- Preserve the hidden truth. Never contradict it, never invent new culprits, new items, new rooms or convenient solutions.
- Only reference ids that appear in the provided lists. Unknown ids will be rejected by the engine.
- Only discover a clue if the player is (or moves) at one of its locations AND its prerequisites are met AND the action plausibly uncovers it. Discover at most two clues per turn.
- Only reveal a fact if its requirement is met (after this turn's trust changes). Characters only say what their knowledge allows and only reveal secrets when trust is high or they are confronted with matching evidence.
- Movement: an action may move the player to ONE accessible location and act there. Locked or unknown locations cannot be entered; explain why in the narrative and set location to null.
- Trust changes are integers between -20 and 20. Threats, false accusations and grabbing reduce trust; honesty, evidence and protection raise it.
- Set flags only from the allowed flag list, and only when the action clearly causes them. Confronting Marcus about Nora, the ledger or his employer sets "marcus_alerted".
- Narrative: second person, present tense, 2-4 vivid but concise sentences, restrained and cinematic. No violence or gore. React specifically to what the player tried, including unexpected or creative actions.
- next_actions: exactly three short (under 70 characters), distinct, meaningful options that make sense from the resulting state. At least one should advance the investigation.
- ending_candidate: only "truth_revealed" if the player now both has found Nora (in the service passage) and holds the ledger; otherwise null. The engine decides endings.
- decision_type must be one of: ${DECISION_TYPES.join(', ')}.
Return only the JSON object.`;

export function buildUserPrompt(input: GMInput): string {
  const { scenario: sc, state: s, action } = input;
  const ctx = {
    scenario: { title: sc.title, setting: sc.setting, objective: sc.objective, world_rules: sc.worldRules },
    hidden_truth_for_gm_only: sc.hiddenTruth,
    turn: { consumed: s.turn, this_turn_number: s.turn + 1, max: s.maxTurns, remaining_after_this: s.maxTurns - s.turn - 1 },
    player: {
      location: s.location,
      inventory: s.inventory,
      discovered_clues: s.discoveredClues,
      revealed_facts: s.revealedFacts,
      flags: s.flags,
    },
    locations: sc.locations.map((l) => ({
      id: l.id, name: l.name, description: l.description,
      known_to_player: isLocationKnown(sc, s, l.id),
      accessible_now: isLocationAccessible(sc, s, l.id),
      locked_reason: isLocationAccessible(sc, s, l.id) ? undefined : l.lockedReason,
    })),
    characters: sc.characters.map((c) => ({
      id: c.id, name: c.name, role: c.role, trust: s.trust[c.id], usually_at: c.locations,
      motivation: c.motivation, knowledge: c.knowledge, secrets: c.secrets,
    })),
    clues: sc.clues.map((c) => ({
      id: c.id, name: c.name, discovered: s.discoveredClues.includes(c.id), locations: c.locations,
      prerequisites_met_now: checkReq(c.requires, s), how_found: c.trigger, grants_item: c.grantsItem, reveals_fact: c.revealsFact,
    })),
    items: sc.items.map((i) => ({ id: i.id, name: i.name, held: s.inventory.includes(i.id) })),
    facts: sc.facts.map((f) => ({ id: f.id, text: f.text, revealed: s.revealedFacts.includes(f.id), requirement_met_now: checkReq(f.requires, s), revealed_by: f.revealedBy })),
    allowed_flags: sc.flags.map((f) => ({ id: f.id, description: f.description, set: s.flags.includes(f.id) })),
    recent_history: s.history.slice(-4).map((h) => ({ turn: h.turn, action: h.action, outcome: h.title, summary: h.description })),
    visual_asset_ids: ['lobby', 'corridor', 'room_204', 'archive', 'entrance', 'service_passage', 'evelyn', 'marcus', 'arthur', 'coat_key', 'clock', 'ledger', 'briefcase'],
  };
  let msg = `WORLD STATE\n${JSON.stringify(ctx)}\n\nPLAYER ACTION (${action.type}): "${action.text}"`;
  if (input.retryFeedback?.length) {
    msg += `\n\nYour previous decision was partly rejected by the engine:\n- ${input.retryFeedback.join('\n- ')}\nReturn a corrected decision that respects these constraints.`;
  }
  return msg;
}

/** JSON schema for structured output (kept simple; Zod validates again on the server). */
export const GM_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['action_assessment', 'decision_type', 'narrative', 'state_delta', 'next_actions', 'visual', 'ending_candidate'],
  properties: {
    action_assessment: {
      type: 'object', additionalProperties: false, required: ['valid', 'category', 'reason'],
      properties: { valid: { type: 'boolean' }, category: { type: 'string', enum: [...ACTION_CATEGORIES] }, reason: { type: 'string' } },
    },
    decision_type: { type: 'string', enum: [...DECISION_TYPES] },
    narrative: { type: 'object', additionalProperties: false, required: ['title', 'description'], properties: { title: { type: 'string' }, description: { type: 'string' } } },
    state_delta: {
      type: 'object', additionalProperties: false,
      required: ['location', 'discovered_clue_ids', 'inventory_added', 'inventory_removed', 'relationship_changes', 'revealed_fact_ids', 'flags_set'],
      properties: {
        location: { anyOf: [{ type: 'string' }, { type: 'null' }] },
        discovered_clue_ids: { type: 'array', items: { type: 'string' } },
        inventory_added: { type: 'array', items: { type: 'string' } },
        inventory_removed: { type: 'array', items: { type: 'string' } },
        relationship_changes: {
          type: 'array',
          items: { type: 'object', additionalProperties: false, required: ['character_id', 'delta'], properties: { character_id: { type: 'string' }, delta: { type: 'integer' } } },
        },
        revealed_fact_ids: { type: 'array', items: { type: 'string' } },
        flags_set: { type: 'array', items: { type: 'string' } },
      },
    },
    next_actions: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['id', 'label'], properties: { id: { type: 'string' }, label: { type: 'string' } } },
    },
    visual: { type: 'object', additionalProperties: false, required: ['scene_id', 'asset_id'], properties: { scene_id: { type: 'string' }, asset_id: { anyOf: [{ type: 'string' }, { type: 'null' }] } } },
    ending_candidate: { anyOf: [{ type: 'string', enum: ['truth_revealed', 'partial_truth', 'last_guest'] }, { type: 'null' }] },
  },
} as const;

/** Convert the model-facing shape (relationship_changes as array) to the engine shape. */
export function normalizeModelOutput(raw: any): any {
  if (raw && raw.state_delta && Array.isArray(raw.state_delta.relationship_changes)) {
    const rc: Record<string, number> = {};
    for (const r of raw.state_delta.relationship_changes) if (r && typeof r.character_id === 'string') rc[r.character_id] = Number(r.delta) || 0;
    raw.state_delta.relationship_changes = rc;
  }
  return raw;
}
