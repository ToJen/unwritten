/**
 * Deterministic rules-based game master. Keeps the game fully playable with no model available.
 * It is honest about being a fallback: it recognises a fixed set of intents via keywords.
 */
import type { GMDecision } from '../../src/game/schemas';
import type { GameState } from '../../src/game/types';
import type { Scenario } from '../scenarios/types';
import { checkReq, defaultSuggestions, isLocationAccessible } from '../engine/engine';
import type { GMInput, GMProvider } from './types';

type D = GMDecision;
const has = (s: GameState, c: string) => s.discoveredClues.includes(c);
const words = (t: string, ...ks: string[]) => ks.some((k) => t.includes(k));

function base(s: GameState, sc: Scenario, partial: Partial<D> & Pick<D, 'decision_type' | 'narrative'>): D {
  return {
    action_assessment: { valid: true, category: 'plausible', reason: 'Resolved by deterministic rules.' },
    state_delta: { location: null, discovered_clue_ids: [], inventory_added: [], inventory_removed: [], relationship_changes: {}, revealed_fact_ids: [], flags_set: [] },
    next_actions: [],
    visual: { scene_id: s.location, asset_id: null },
    ending_candidate: null,
    ...partial,
  } as D;
}

function invalid(s: GameState, sc: Scenario, title: string, description: string, reason: string): D {
  return base(s, sc, {
    action_assessment: { valid: false, category: 'impossible', reason },
    decision_type: 'INVALID_ACTION',
    narrative: { title, description },
  });
}

function failed(s: GameState, sc: Scenario, title: string, description: string, reason: string, trust: Record<string, number> = {}): D {
  return base(s, sc, {
    action_assessment: { valid: true, category: 'ineffective', reason },
    decision_type: 'FAILED_ACTION',
    narrative: { title, description },
    state_delta: { location: null, discovered_clue_ids: [], inventory_added: [], inventory_removed: [], relationship_changes: trust, revealed_fact_ids: [], flags_set: [] },
  });
}

function delta(p: Partial<D['state_delta']>): D['state_delta'] {
  return { location: null, discovered_clue_ids: [], inventory_added: [], inventory_removed: [], relationship_changes: {}, revealed_fact_ids: [], flags_set: [], ...p };
}

/** Move into a location if accessible; returns location id or null + reason. */
function tryMove(sc: Scenario, s: GameState, id: string): { ok: boolean; reason?: string } {
  if (s.location === id) return { ok: true };
  if (isLocationAccessible(sc, s, id)) return { ok: true };
  return { ok: false, reason: sc.locations.find((l) => l.id === id)?.lockedReason ?? 'You cannot get there.' };
}

/** Evaluate a would-be state with the move/trust applied, for prerequisite checks. */
function hypothetical(s: GameState, loc: string, trust: Record<string, number> = {}): GameState {
  const t = { ...s.trust };
  for (const [k, v] of Object.entries(trust)) t[k] = (t[k] ?? 0) + v;
  return { ...s, location: loc, trust: t };
}

export function decideDeterministic(input: GMInput): D {
  const { scenario: sc, state: s, action } = input;
  const t = ` ${action.text.toLowerCase()} `;
  const id = action.id ?? '';

  // --- Impossible / out-of-world actions -----------------------------------------
  if (words(t, ' fly', 'teleport', 'magic', 'spell', ' gun', 'pistol', 'shoot', 'kill ', 'stab', 'knife', 'explode', 'burn the hotel', 'time travel')) {
    return invalid(s, sc, 'Not in This Story', 'The storm, the locked doors and the clock are real. Nothing in the Vesper bends to that. You lose precious minutes steadying yourself.', 'The action relies on abilities or objects that do not exist in this world.');
  }
  if (words(t, 'call the police', 'call police', 'call for help', 'phone the police', 'phone for help', 'use the phone', 'drive away', 'leave the hotel', 'escape the hotel', 'call 911', 'get help from town')) {
    return invalid(s, sc, 'Cut Off', 'The phone line is dead and the only road is buried under fallen pines. Until dawn, the Vesper is the whole world.', 'Phones are dead and the road is blocked until dawn.');
  }

  // Social actions aimed at a character are routed to that character, even if they mention objects.
  const mentionsChar = words(t, 'evelyn', 'receptionist', 'marcus', 'arthur', 'caretaker', 'finch', 'the man');
  const social = words(t, ' ask', ' tell', ' show', 'question', ' talk', 'speak', 'confront', 'accuse', 'persuade', 'convince', 'threaten', 'reassure', ' press', 'compare');
  const obj = !(mentionsChar && social);

  // --- Service passage ------------------------------------------------------------
  if (id === 'go_service_passage' || (obj && words(t, 'service passage', 'dumbwaiter', 'laundry', 'passage', 'where nora is hiding', 'hidden passage'))) {
    const m = tryMove(sc, s, 'service_passage');
    if (!m.ok) return failed(s, sc, 'Walls Without Doors', 'You walk the ground floor, tapping panels and opening linen cupboards. If there is a hidden way through the Vesper, you do not know where it starts.', 'The player has not learned where the service passage is.');
    return base(s, sc, {
      action_assessment: { valid: true, category: 'clever', reason: 'The player knows where the passage is.' },
      decision_type: 'RESOLVE_OBJECTIVE',
      narrative: { title: 'Lantern Light', description: 'Behind the laundry, past the old dumbwaiter shaft, a lantern glows. Nora flinches, then recognises you and almost laughs. She tells you everything: the ghost guests, the ledger, Marcus cornering her at 11:40, the breaker she pulled at 11:47.' },
      state_delta: delta({ location: 'service_passage', revealed_fact_ids: ['nora_found'], flags_set: ['found_nora'] }),
    });
  }

  // --- Archive / ledger ------------------------------------------------------------
  if (id === 'search_archive' || (obj && words(t, 'archive', 'basement', '1987', 'ledger'))) {
    const m = tryMove(sc, s, 'archive');
    if (!m.ok) return failed(s, sc, 'The Iron Door', `You find the basement stairs and an iron door at the bottom. ${m.reason}`, 'Archive is locked.');
    if (s.flags.includes('ledger_removed')) return failed(s, sc, 'An Empty Shelf', 'Between volumes 1987-A and 1988 there is a clean rectangle in the dust. Someone was here before you.', 'The ledger was already removed.');
    if (s.inventory.includes('ledger')) return failed(s, sc, 'Old Paper', 'You already hold the ledger that matters. The rest of the archive is decades of honest arithmetic.', 'Ledger already held.');
    const knowsRef = has(s, 'noras_notebook');
    return base(s, sc, {
      action_assessment: { valid: true, category: knowsRef ? 'clever' : 'plausible', reason: 'The archive is accessible and the ledger is still on its shelf.' },
      decision_type: 'DISCOVER_CLUE',
      narrative: {
        title: 'Volume 1987-B',
        description: knowsRef
          ? 'Arthur\'s lantern finds it in seconds: 1987-B, its spine newer than its date. Inside, hundreds of cash-paid stays for guests who never existed, each initialled J.G.'
          : 'Shelf after shelf of ledgers. You pull the one whose spine is newer than its date — 1987-B — and find hundreds of cash-paid stays for guests who never existed, each initialled J.G.',
      },
      state_delta: delta({ location: 'archive', discovered_clue_ids: ['ledger_1987b'], inventory_added: ['ledger'], revealed_fact_ids: ['ghost_guest_fraud'] }),
    });
  }

  // --- Room 204 --------------------------------------------------------------------
  if (id === 'search_room_204' || id === 'search_wardrobe' || (obj && words(t, '204', 'her room', 'nora\'s room', 'wardrobe', 'upstairs room'))) {
    const m = tryMove(sc, s, 'room_204');
    if (!m.ok) return failed(s, sc, 'Locked', `You climb to the second floor. The door of 204 does not move. ${m.reason}`, 'Room 204 is locked.');
    const wantsWardrobe = id === 'search_wardrobe' || words(t, 'wardrobe', 'closet', 'thorough');
    const target = !has(s, 'noras_notebook') && !wantsWardrobe ? 'noras_notebook' : !has(s, 'dumbwaiter_sketch') ? 'dumbwaiter_sketch' : !has(s, 'noras_notebook') ? 'noras_notebook' : null;
    if (!target) return failed(s, sc, 'Nothing More', 'You have already taken what Room 204 had to give. The empty suitcase stares back.', 'All clues in room 204 already found.');
    if (target === 'noras_notebook') {
      return base(s, sc, {
        decision_type: 'DISCOVER_CLUE',
        narrative: { title: 'Her Handwriting', description: 'The key turns. Inside: an overturned lamp, an empty suitcase, and under the mattress, Nora\'s notebook. "Ghost guests — paid in cash, never existed. The real ledger is 1987-B, basement archive. M.R. is watching me."' },
        state_delta: delta({ location: 'room_204', discovered_clue_ids: ['noras_notebook'], revealed_fact_ids: ['ghost_guest_fraud'] }),
      });
    }
    return base(s, sc, {
      action_assessment: { valid: true, category: 'clever', reason: 'Searching where Nora might have left a trail.' },
      decision_type: 'DISCOVER_CLUE',
      narrative: { title: 'Safe — A.F.', description: 'Folded into the wardrobe\'s hinge, a pencil sketch: the laundry, the old dumbwaiter shaft, and a narrow passage marked "safe — A.F." Nora wanted someone to follow.' },
      state_delta: delta({ location: 'room_204', discovered_clue_ids: ['dumbwaiter_sketch'] }),
    });
  }

  // --- Coat ------------------------------------------------------------------------
  if (id === 'examine_coat' || (obj && words(t, 'coat', 'pocket', 'lining', 'jacket'))) {
    if (!['lobby', 'reception'].includes(s.location)) return failed(s, sc, 'Elsewhere', 'Nora\'s coat hangs in the lobby, far from here.', 'Coat is not at this location.');
    if (has(s, 'room_key_204')) return failed(s, sc, 'Empty Pockets', 'You check the coat again. A cinema stub, a hair tie. Nothing you did not already find.', 'Coat already searched.');
    return base(s, sc, {
      action_assessment: { valid: true, category: 'plausible', reason: 'The coat is within reach behind the desk.' },
      decision_type: 'DISCOVER_CLUE',
      narrative: { title: 'Room 204', description: 'Evelyn says your name sharply, too late. In the coat\'s torn lining your fingers close on brass: a room key on an engraved fob. 204. Nora was a guest here. Someone is lying.' },
      state_delta: delta({ location: 'reception', discovered_clue_ids: ['room_key_204'], inventory_added: ['brass_key_204'], revealed_fact_ids: ['nora_checked_in'], relationship_changes: { evelyn: -5 } }),
    });
  }

  // --- Clock -----------------------------------------------------------------------
  if (id === 'examine_clock' || (obj && words(t, 'clock', '11:47', 'power', 'breaker', 'lights'))) {
    if (has(s, 'stopped_clock')) return failed(s, sc, 'Still 11:47', 'The hands have not moved. Neither has your understanding.', 'Clock already examined.');
    if (!['lobby', 'reception'].includes(s.location)) return failed(s, sc, 'Elsewhere', 'The clock is in the lobby.', 'Not at the clock.');
    return base(s, sc, {
      action_assessment: { valid: true, category: 'clever', reason: 'The clock is a deliberate anomaly.' },
      decision_type: 'DISCOVER_CLUE',
      narrative: { title: 'The Moment the Lights Died', description: 'The clock is electric. It stopped when the power cut at 11:47 — and the storm did not trip the breaker. Someone pulled it by hand, then restored it minutes later. Someone needed the dark.' },
      state_delta: delta({ discovered_clue_ids: ['stopped_clock'], revealed_fact_ids: ['breaker_pulled'] }),
    });
  }

  // --- Register --------------------------------------------------------------------
  if (id === 'check_register' || (obj && words(t, 'register', 'guest book', 'guestbook', 'records', 'check-in'))) {
    if (has(s, 'torn_register')) return failed(s, sc, 'The Missing Page', 'The torn edge is still there. So are the faint impressions: N. Hale — 204.', 'Already found.');
    const hyp = hypothetical(s, 'reception');
    const clue = sc.clues.find((c) => c.id === 'torn_register')!;
    if (!checkReq(clue.requires, hyp)) {
      return failed(s, sc, 'Evelyn\'s Hand', 'You reach for the register. Evelyn closes it with one flat palm. "Guest records are private." Her eyes do not leave yours.', 'Evelyn guards the register; player needs her cooperation, a distraction or evidence.', { evelyn: -5 });
    }
    return base(s, sc, {
      decision_type: 'DISCOVER_CLUE',
      narrative: { title: 'Torn Out', description: 'Tonight\'s page is gone, torn close to the spine. But a pen leaves ghosts: on the page beneath, pressed into the paper, "N. Hale — 204 — 9:10 PM".' },
      state_delta: delta({ location: 'reception', discovered_clue_ids: ['torn_register'], revealed_fact_ids: ['evelyn_erased_checkin'] }),
    });
  }

  // --- Distractions ----------------------------------------------------------------
  if (words(t, 'distract')) {
    if (words(t, 'marcus', 'man', 'guest', 'briefcase')) {
      return base(s, sc, {
        action_assessment: { valid: true, category: 'risky', reason: 'A distraction can work once.' },
        decision_type: 'CREATE_CONSEQUENCE',
        narrative: { title: 'A Spilled Drink', description: 'You knock a decanter from the bar cart. Marcus jumps up to avoid the spreading whisky — and for a moment, his briefcase sits alone on the armchair.' },
        state_delta: delta({ flags_set: ['marcus_distracted'] }),
      });
    }
    return base(s, sc, {
      action_assessment: { valid: true, category: 'risky', reason: 'Evelyn can be drawn away briefly.' },
      decision_type: 'CREATE_CONSEQUENCE',
      narrative: { title: 'A Draught in the Hall', description: 'You report water pouring under the entrance door. Evelyn hesitates, then hurries to look. The desk — and the register — are unguarded.' },
      state_delta: delta({ flags_set: ['evelyn_distracted'] }),
    });
  }

  // --- Briefcase -------------------------------------------------------------------
  if (words(t, 'briefcase', 'his case', 'bag')) {
    if (has(s, 'marcus_briefcase')) return failed(s, sc, 'Already Seen', 'You know what the briefcase holds.', 'Already found.');
    if (s.flags.includes('marcus_distracted')) {
      return base(s, sc, {
        action_assessment: { valid: true, category: 'clever', reason: 'Marcus is distracted.' },
        decision_type: 'DISCOVER_CLUE',
        narrative: { title: 'Letter of Instruction', description: 'Blank invoices on Vesper letterhead. Beneath them, a letter signed J. Graves: the bearer is to collect "1987-B" and leave at first light. Marcus is no stranded guest.' },
        state_delta: delta({ discovered_clue_ids: ['marcus_briefcase'], revealed_fact_ids: ['marcus_works_for_owner'] }),
      });
    }
    if (words(t, 'grab', 'snatch', 'steal', 'take', 'force', 'rip')) {
      return base(s, sc, {
        action_assessment: { valid: true, category: 'risky', reason: 'Seizing the briefcase works, but Marcus now knows.' },
        decision_type: 'ESCALATE_CONFLICT',
        narrative: { title: 'Snatched', description: 'You wrench the briefcase from his grip and spill it across the marble: blank Vesper invoices, and a letter from J. Graves ordering the bearer to collect "1987-B" at dawn. Marcus gathers himself, pale and furious, and walks quickly toward the stairs down.' },
        state_delta: delta({ flags_set: ['briefcase_grabbed', 'marcus_alerted'], discovered_clue_ids: ['marcus_briefcase'], revealed_fact_ids: ['marcus_works_for_owner'], relationship_changes: { marcus: -20, evelyn: -5 } }),
      });
    }
    return failed(s, sc, 'A Firm Grip', 'Marcus sees you looking and pulls the briefcase onto his lap. "Work papers," he says, too quickly.', 'He will not open it voluntarily.', { marcus: -5 });
  }

  // --- Characters ------------------------------------------------------------------
  const hostile = words(t, 'accuse', 'threaten', 'liar', 'lying', 'grab her', 'grab him', 'force', 'shout', 'yell', 'demand');
  const friendly = words(t, 'friend', 'help', 'trust', 'honest', 'please', 'protect', 'reassure', 'calm');

  if (id === 'talk_arthur' || words(t, 'arthur', 'caretaker', 'finch')) {
    if (words(t, 'come with', 'accompany', 'escort', 'open the', 'unlock', 'take me', 'join me')) {
      const hyp = (s.trust.arthur ?? 0) + (friendly ? 5 : 0);
      if (hyp >= 55) {
        return base(s, sc, {
          decision_type: 'REDUCE_CONFLICT',
          narrative: { title: 'The Keys', description: 'Arthur studies you, then unhooks his ring of keys. "Stay close. Touch nothing I don\'t." He will open doors for you now.' },
          state_delta: delta({ flags_set: ['arthur_escort'], relationship_changes: { arthur: friendly ? 5 : 0 } }),
        });
      }
      return failed(s, sc, 'Not Yet', 'Arthur shakes his head. "I don\'t open doors for strangers, not tonight." But he lingers, as if waiting for a reason.', 'Arthur does not trust the player enough yet.', { arthur: 5 });
    }
    if (hostile) {
      return base(s, sc, {
        action_assessment: { valid: true, category: 'risky', reason: 'Accusing Arthur without evidence.' },
        decision_type: 'CHANGE_RELATIONSHIP',
        narrative: { title: 'A Closed Door', description: 'Arthur\'s face goes still. "Thirty years," he says quietly, and walks away down the service stairs.' },
        state_delta: delta({ relationship_changes: { arthur: -15 } }),
      });
    }
    const evidence = has(s, 'dumbwaiter_sketch') || has(s, 'noras_notebook') || has(s, 'muddy_bootprints');
    const gain = evidence ? 20 : friendly ? 12 : 6;
    const hyp = hypothetical(s, s.location, { arthur: gain });
    const reveal = checkReq(sc.facts.find((f) => f.id === 'arthur_hid_nora')!.requires, hyp);
    const escort = (hyp.trust.arthur ?? 0) >= 55;
    return base(s, sc, {
      action_assessment: { valid: true, category: evidence ? 'clever' : 'plausible', reason: evidence ? 'Showing Nora\'s trail proves the player is her friend.' : 'Honest approach to a guarded man.' },
      decision_type: reveal ? 'REVEAL_INFORMATION' : 'DEVELOP_CHARACTER',
      narrative: reveal
        ? { title: 'Safe — A.F.', description: '"A.F.," Arthur says, looking at what you carry. "That\'s me." He lowers his voice. "I found her on the stairs in the dark. She\'s behind the laundry, in the old dumbwaiter passage. I\'ll take you — and if you want what she found, I have the archive key."' }
        : { title: 'The Caretaker', description: `Arthur listens without interrupting. "${has(s, 'stopped_clock') ? 'Somebody pulled that breaker by hand' : 'Storms do strange things to an old building'}," he says finally. "You'd best be who you say you are." He is weighing you.` },
      state_delta: delta({ relationship_changes: { arthur: gain }, revealed_fact_ids: reveal ? ['arthur_hid_nora'] : [], flags_set: escort ? ['arthur_escort'] : [] }),
    });
  }

  if (id === 'approach_marcus' || words(t, 'marcus', 'olive', 'the man', 'stranger', 'stranded', 'guest by the window')) {
    const mentionsNora = words(t, 'nora', 'ledger', '1987', 'why he is really here', 'really here', 'graves', 'work for');
    if (hostile || mentionsNora) {
      const exposed = s.revealedFacts.includes('marcus_works_for_owner');
      return base(s, sc, {
        action_assessment: { valid: true, category: 'risky', reason: 'Confronting Marcus alerts him.' },
        decision_type: 'ESCALATE_CONFLICT',
        narrative: exposed
          ? { title: 'Cornered', description: 'You quote Graves\'s letter back to him. Marcus\'s composure cracks. "You don\'t understand who you\'re dealing with," he says — and his eyes flick, involuntarily, toward the basement stairs.' }
          : { title: 'A Nerve Touched', description: '"Never heard of her," Marcus says. But his hand tightens on the briefcase, and when he thinks you have looked away, he glances toward the basement stairs.' },
        state_delta: delta({ flags_set: ['marcus_alerted'], relationship_changes: { marcus: -15 } }),
      });
    }
    return base(s, sc, {
      decision_type: 'DEVELOP_CHARACTER',
      narrative: { title: 'Car Trouble', description: 'Marcus says his car died on the coast road; he walked here in the rain two nights ago. Two nights — but his shoes are dry and his coat is pressed. He keeps one hand on his briefcase the whole time.' },
      state_delta: delta({ relationship_changes: { marcus: 5 } }),
    });
  }

  if (id === 'question_evelyn' || words(t, 'evelyn', 'receptionist', 'desk clerk')) {
    if (hostile && !s.inventory.includes('brass_key_204')) {
      return base(s, sc, {
        action_assessment: { valid: true, category: 'risky', reason: 'Accusation without evidence.' },
        decision_type: 'CHANGE_RELATIONSHIP',
        narrative: { title: 'Ice', description: '"I have told you twice," Evelyn says, each word filed smooth. "No one checked in." She picks up the dead phone and pretends to dial, ending the conversation.' },
        state_delta: delta({ relationship_changes: { evelyn: -15 } }),
      });
    }
    const evidence = s.inventory.includes('brass_key_204') || has(s, 'torn_register');
    const gain = evidence ? (friendly ? 15 : 10) : friendly ? 10 : -5;
    const hyp = hypothetical(s, s.location, { evelyn: gain });
    const reveal = checkReq(sc.facts.find((f) => f.id === 'evelyn_erased_checkin')!.requires, hyp);
    const revealMarcus = checkReq(sc.facts.find((f) => f.id === 'marcus_works_for_owner')!.requires, hyp);
    if (reveal) {
      return base(s, sc, {
        action_assessment: { valid: true, category: 'clever', reason: 'Gentle pressure with evidence.' },
        decision_type: 'REVEAL_INFORMATION',
        narrative: { title: 'Orders', description: `Evelyn looks at the key in your hand for a long moment. "Mr. Graves phoned at five to midnight. He told me she was never here." Her voice drops. "I did what he said. I'm not proud of it.${revealMarcus ? ' And the man by the window — Graves hasn\'t charged him a penny in two days.' : ''}"` },
        state_delta: delta({ relationship_changes: { evelyn: gain }, revealed_fact_ids: ['evelyn_erased_checkin', 'nora_checked_in', ...(revealMarcus ? ['marcus_works_for_owner'] : [])] }),
      });
    }
    return base(s, sc, {
      decision_type: gain > 0 ? 'DEVELOP_CHARACTER' : 'FAILED_ACTION',
      action_assessment: { valid: true, category: gain > 0 ? 'plausible' : 'ineffective', reason: gain > 0 ? 'Evelyn softens slightly.' : 'Without evidence, Evelyn repeats her story.' },
      narrative: gain > 0
        ? { title: 'A Crack in the Varnish', description: 'Evelyn says nothing for a while. "The coat was left in the lobby," she offers finally — a lie, but a softer one. She glances at the archive key hook. It is empty; Arthur has it.' }
        : { title: 'No One Checked In', description: '"Lost property," Evelyn says of the coat, smoothly. "People leave all sorts of things." She does not look at the hook.' },
      state_delta: delta({ relationship_changes: { evelyn: gain } }),
    });
  }

  // --- Movement & searching -------------------------------------------------------
  if (words(t, 'corridor', 'footprint', 'bootprint', 'tracks', 'second floor', 'hallway', 'upstairs')) {
    const found = !has(s, 'muddy_bootprints');
    return base(s, sc, {
      decision_type: found ? 'DISCOVER_CLUE' : 'MOVE_LOCATION',
      narrative: found
        ? { title: 'Wet Bootprints', description: 'On the burgundy carpet, heavy work-boot prints — fresh, repeated, leading from the corridor to the service stairs. Someone has walked this route several times tonight, carrying water.' }
        : { title: 'The Corridor', description: 'The sconces flicker. The prints are still there, still leading to the service stairs.' },
      state_delta: delta({ location: 'corridor', discovered_clue_ids: found ? ['muddy_bootprints'] : [] }),
    });
  }
  if (words(t, 'entrance', 'door', 'outside', 'storm', 'road', 'window')) {
    return base(s, sc, {
      decision_type: 'MOVE_LOCATION',
      action_assessment: { valid: true, category: 'ineffective', reason: 'Nothing new at the entrance.' },
      narrative: { title: 'The Storm Wall', description: 'Through the revolving door the storm is a solid thing. Pines lie across the road. No one is leaving before dawn — not you, and not whoever has something to hide.' },
      state_delta: delta({ location: 'entrance' }),
    });
  }
  if (words(t, 'lobby', 'go back', 'return')) {
    return base(s, sc, {
      decision_type: 'MOVE_LOCATION',
      narrative: { title: 'Back to the Lobby', description: 'The clock still reads 11:47. Evelyn watches you return. The chair by the window is ' + (s.flags.includes('marcus_alerted') ? 'empty.' : 'still occupied by Marcus.') },
      state_delta: delta({ location: 'lobby' }),
    });
  }

  // --- Unknown --------------------------------------------------------------------
  return failed(s, sc, 'Minutes Lost', 'You try, but nothing in the Vesper answers to it. The storm rattles the windows. The night is shorter than it was.', 'The deterministic fallback does not recognise this action. A live model would interpret it.');
}

export const fallbackProvider: GMProvider = {
  id: 'fallback',
  label: 'Deterministic rules (fallback)',
  available: () => true,
  async decide(input) {
    const d = decideDeterministic(input);
    d.next_actions = defaultSuggestions(input.scenario, applyPreview(input.state, d)).slice(0, 3);
    return d;
  },
};

/** Rough preview so suggestions reflect the clue just found. */
function applyPreview(s: GameState, d: D): GameState {
  return {
    ...s,
    discoveredClues: [...s.discoveredClues, ...d.state_delta.discovered_clue_ids],
    inventory: [...s.inventory, ...d.state_delta.inventory_added],
    flags: [...s.flags, ...(d.state_delta.flags_set ?? [])],
    location: d.state_delta.location ?? s.location,
  };
}
