/** Scenario definition types. Scenario files live server-side only: they contain the hidden truth. */

export type Cond =
  | { item: string }
  | { clue: string }
  | { fact: string }
  | { flag: string }
  | { notFlag: string }
  | { location: string }
  | { trust: { char: string; gte: number } };

/** A requirement is satisfied when ALL of `all` hold and (if present) at least ONE of `any` holds. */
export interface Req {
  all?: (Cond | Req)[];
  any?: (Cond | Req)[];
}

export interface LocationDef {
  id: string;
  name: string;
  description: string;
  asset: string;
  /** Requirement to enter. Omitted = always accessible. */
  access?: Req;
  /** Shown to the player only once this holds. Omitted = always known. */
  known?: Req;
  /** Text shown when access is denied. */
  lockedReason?: string;
  neighbors: string[];
}

export interface CharacterDef {
  id: string;
  name: string;
  role: string;
  publicBio: string;
  portrait: string;
  initialTrust: number;
  /** Where they can usually be found. */
  locations: string[];
  /** Hidden: GM-only. */
  motivation: string;
  knowledge: string[];
  secrets: string[];
}

export interface ClueDef {
  id: string;
  name: string;
  description: string;
  asset?: string;
  /** Locations where it can be discovered. */
  locations: string[];
  requires?: Req;
  /** Hint the GM uses to decide when an action discovers it (not shown to player). */
  trigger: string;
  grantsItem?: string;
  revealsFact?: string;
}

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  asset?: string;
}

export interface FactDef {
  id: string;
  text: string;
  /** Requirement for the fact to be legitimately revealed. */
  requires: Req;
  /** Hidden GM note on who/what can reveal it. */
  revealedBy: string;
}

export interface FlagDef {
  id: string;
  description: string;
  requires?: Req;
}

export interface EndingDef {
  id: 'truth_revealed' | 'partial_truth' | 'last_guest';
  title: string;
  asset: string;
  summary: string;
  condition?: Req;
}

export interface Scenario {
  id: string;
  title: string;
  setting: string;
  premise: string;
  objective: string;
  maxTurns: number;
  startLocation: string;
  openingTitle: string;
  openingNarrative: string;
  openingActions: { id: string; label: string }[];
  worldRules: string[];
  hiddenTruth: string;
  locations: LocationDef[];
  characters: CharacterDef[];
  clues: ClueDef[];
  items: ItemDef[];
  facts: FactDef[];
  flags: FlagDef[];
  endings: EndingDef[];
  initialClues: string[];
  initialInventory: string[];
}
