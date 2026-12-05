/** Shared, non-secret types used by both the server and the browser client. */
import type { GMDecision } from './schemas';

export interface HistoryEntry {
  turn: number;
  action: string;
  actionType: 'suggested' | 'custom';
  title: string;
  description: string;
  decisionType: GMDecision['decision_type'];
  category: GMDecision['action_assessment']['category'];
  valid: boolean;
  provider: string;
  changes: string[];
}

/** Authoritative per-session state (server-held). Contains no hidden scenario truth. */
export interface GameState {
  sessionId: string;
  scenarioId: string;
  turn: number; // number of turns consumed
  maxTurns: number;
  location: string;
  objective: string;
  discoveredClues: string[];
  inventory: string[];
  trust: Record<string, number>;
  revealedFacts: string[];
  flags: string[];
  /** Turn at which Marcus will remove the ledger, if alerted. */
  pendingLedgerRemovalTurn: number | null;
  history: HistoryEntry[];
  availableActions: { id: string; label: string }[];
  scene: { title: string; description: string; asset: string; sceneId: string };
  status: 'playing' | 'ended';
  ending: { id: string; title: string; summary: string; narrative: string; asset: string } | null;
  createdAt: number;
  updatedAt: number;
  version: number;
}

/** What the browser sees: state plus names/descriptions for things the player has legitimately discovered. */
export interface PublicView {
  state: GameState;
  scenario: { id: string; title: string; premise: string; objective: string; setting: string };
  location: { id: string; name: string; description: string; asset: string };
  knownLocations: { id: string; name: string; accessible: boolean; current: boolean }[];
  clues: { id: string; name: string; description: string; asset?: string }[];
  items: { id: string; name: string; description: string; asset?: string }[];
  facts: { id: string; text: string }[];
  characters: { id: string; name: string; role: string; bio: string; portrait: string; trust: number }[];
  /** Spoiler-light hints shown only on the ending screen. */
  missed?: string[];
}

export interface TurnDebug {
  provider: string;
  requestedProvider: string;
  latencyMs: number;
  attempts: number;
  rawDecision: unknown;
  validation: { ok: boolean; issues: string[]; applied: string[] };
  fallbackReason?: string;
}

export interface TurnResponse {
  view: PublicView;
  debug: TurnDebug;
}
