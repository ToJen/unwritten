import { z } from 'zod';

/** Decision categories the game master may choose. */
export const DECISION_TYPES = [
  'DISCOVER_CLUE',
  'REVEAL_INFORMATION',
  'DEVELOP_CHARACTER',
  'CHANGE_RELATIONSHIP',
  'MOVE_LOCATION',
  'ACQUIRE_ITEM',
  'USE_ITEM',
  'CREATE_CONSEQUENCE',
  'ESCALATE_CONFLICT',
  'REDUCE_CONFLICT',
  'INVALID_ACTION',
  'FAILED_ACTION',
  'RESOLVE_OBJECTIVE',
  'END_GAME',
] as const;

export const ACTION_CATEGORIES = ['plausible', 'impossible', 'ineffective', 'clever', 'risky'] as const;
export const ENDING_IDS = ['truth_revealed', 'partial_truth', 'last_guest'] as const;

export const NextActionSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(90),
});

/** The structured contract every game-master provider must return. */
export const GMDecisionSchema = z.object({
  action_assessment: z.object({
    valid: z.boolean(),
    category: z.enum(ACTION_CATEGORIES),
    reason: z.string().max(400),
  }),
  decision_type: z.enum(DECISION_TYPES),
  narrative: z.object({
    title: z.string().min(1).max(80),
    description: z.string().min(1).max(900),
  }),
  state_delta: z.object({
    location: z.string().nullable(),
    discovered_clue_ids: z.array(z.string()).default([]),
    inventory_added: z.array(z.string()).default([]),
    inventory_removed: z.array(z.string()).default([]),
    relationship_changes: z.record(z.string(), z.number()).default({}),
    revealed_fact_ids: z.array(z.string()).default([]),
    flags_set: z.array(z.string()).default([]),
  }),
  next_actions: z.array(NextActionSchema).min(1).max(4),
  visual: z.object({
    scene_id: z.string(),
    asset_id: z.string().nullable().optional(),
    generation_prompt: z.string().max(400).optional(),
  }),
  ending_candidate: z.enum(ENDING_IDS).nullable(),
});
export type GMDecision = z.infer<typeof GMDecisionSchema>;

export const PlayerActionSchema = z.object({
  type: z.enum(['suggested', 'custom']),
  id: z.string().max(64).optional(),
  text: z.string().min(1).max(280),
});
export type PlayerAction = z.infer<typeof PlayerActionSchema>;
