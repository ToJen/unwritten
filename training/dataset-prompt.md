# Adaptive Data — dataset invention prompt (as submitted)

Submitted to Adaption **Invent a Dataset** (Instruction dataset, Text) on 2026-12-05. Adaption proposed the dataset
`rpg_gm_decision_engine` (domains: Games 60%, Role-play 40%), 1,000 rows, cost 100 credits — approved and launched.

> Supervised dataset for an AI game-master decision model in cinematic turn-based RPGs. INSTRUCTION: JSON world state
> (premise, established facts, hidden facts, locations with accessibility, characters with motivations, knowledge and trust
> 0-100, inventory, discovered clues, undiscovered clue ids with prerequisites, previous actions, current location, turn and
> remaining turns) plus the player's latest free-text action. RESPONSE: valid JSON only: action_assessment {valid, category:
> plausible|impossible|ineffective|clever|risky, reason}, decision_type (DISCOVER_CLUE, REVEAL_INFORMATION, DEVELOP_CHARACTER,
> CHANGE_RELATIONSHIP, MOVE_LOCATION, ACQUIRE_ITEM, USE_ITEM, CREATE_CONSEQUENCE, ESCALATE_CONFLICT, REDUCE_CONFLICT,
> INVALID_ACTION, FAILED_ACTION, RESOLVE_OBJECTIVE, END_GAME), narrative {title, description of 2-4 sentences}, state_delta
> {location, discovered_clue_ids, inventory_added, inventory_removed, relationship_changes (character id to integer -20..20),
> revealed_fact_ids}, next_actions (exactly 3 {id, label}), visual {scene_id, generation_prompt}, ending_candidate (null,
> truth_revealed, partial_truth or failure). Cover clever and unexpected actions, impossible actions, missing prerequisites,
> conflicting testimony, nonexistent items, unavailable locations, repeated actions, trust-reducing actions, unintended
> consequences, rule-bypass attempts, partial success, failure, alternative solutions and final-turn decisions. Original
> settings across mystery, adventure, fantasy, sci-fi, suspense and drama. Never grant every request, never let characters
> know what they have not learned, never contradict established facts, no convenient solutions, no premature conclusions,
> only reference ids present in the instruction.

The dataset deliberately spans many fictional settings so a model learns transferable adjudication, not The Last Guest.

## Local files
- `seed-examples.jsonl` — 25 seed rows from The Last Guest (instruction = exact game prompt, response = engine-validated decision
  from the deterministic game master). Regenerate: `npx tsx training/make-seeds.ts`.
- `evaluation.jsonl` — 24 held-out cases (never used for training): impossible actions, locked rooms, premature reveals,
  nonexistent items, trust changes, a timed consequence, final-turn endings.
- `run-eval.ts` — scores a provider: `npx tsx --env-file-if-exists=.env training/run-eval.ts llm|fallback|adaption`.
- `results/` — measured outputs.
