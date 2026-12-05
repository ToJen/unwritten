import type { GMDecision, PlayerAction } from '../../src/game/schemas';
import type { GameState } from '../../src/game/types';
import type { Scenario } from '../scenarios/types';

export interface GMInput {
  scenario: Scenario;
  state: GameState;
  action: PlayerAction;
  /** Validation issues from a previous attempt this turn, for a single corrective retry. */
  retryFeedback?: string[];
}

export interface GMProvider {
  id: 'llm' | 'adaption' | 'fallback';
  label: string;
  available(): boolean;
  decide(input: GMInput, signal?: AbortSignal): Promise<unknown>;
}

export type { GMDecision };
