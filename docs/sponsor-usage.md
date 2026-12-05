# Sponsor usage — what was actually done

## Figma Weave — the cinematic world

- **Tool:** Weave → Generate, model **Nano Banana 2.1**, 16:9, 1K. 17 images × 7 credits (1,650 → ~1,531 credits).
- **Shared art direction** appended to every prompt: photorealistic psychological thriller, isolated Art Deco hotel at night in
  a severe storm, charcoal / muted amber / dark wood / tungsten / cold blue moonlight, film grain, 35mm, no text.
- **Every image in the game is from Weave.** Exported from the Weave tab and converted to JPEG (≤1600 px, 2.2 MB total):

| File | Used for |
|---|---|
| `locations/exterior.jpg` | Title screen |
| `locations/lobby.jpg`, `corridor.jpg`, `room-204.jpg`, `archive.jpg`, `entrance.jpg`, `service-passage.jpg` | Location scenes |
| `characters/evelyn.jpg`, `marcus.jpg`, `arthur.jpg` | Character scenes + casebook portraits (Reception Desk uses Evelyn's shot) |
| `clues/coat-key.jpg`, `clock.jpg`, `ledger.jpg`, `briefcase.jpg` | Close-ups when a clue is discovered; casebook thumbnails |
| `endings/truth-revealed.jpg`, `partial-truth.jpg`, `last-guest.jpg` | Ending screens |

- **Not done:** an opening video. Weave's video models require a paid plan on this account; the title screen animates the Weave
  exterior still with CSS (slow drift, rain, lightning flicker) instead. No runtime generation: Weave exposed no API we could use.

## Magic Patterns — the interface

- Prompted a new project ("Cinematic Interactive Mystery Game") with the full UI brief. It produced 11 frames: title (with/without
  save, starting), gameplay scene (choosing / writing / success / failure), casebook (clues, inventory, people, history) and
  ending (success / failure).
- **Exported** via Export → Project → Download .zip (React + Tailwind + framer-motion). Raw export kept in
  `design/magic-patterns-export/`.
- **Integrated, not copied blindly:** the theme tokens (`src/index.css`), `Grain`, `Wordmark`, `WritingLoader` were taken
  verbatim; `TitleScreen`, `GameScreen`, `Casebook` and `EndingScreen` are adapted from its frames, with the mock story data
  replaced by live server state (choices, custom actions, trust bars, clues, facts, history, endings, replay, resume).
- Magic Patterns used placeholder content from its own invented story ("The Drowned Bell"); that content was discarded.

## Adaption — the game-master intelligence

- **Adaptive Data → Invent a Dataset**: submitted the game-master spec (`training/dataset-prompt.md`). Adaption proposed
  `rpg_gm_decision_engine` (Instruction dataset; Games 60% / Role-play 40%; 1,000 rows; 100 credits) — approved and launched.
- **Status at submission:** see the "Actual model status" section of `docs/demo.md` (kept current there).
- AutoScientist requires completed ("adapted") data before a run can be configured; per the docs, SFT needs ≥1,000 effective
  rows, which this dataset was sized to meet.
- **AutoScientist launch attempted, refused by the platform:** Instruction Tuning → Tiny AutoScientist (<10B) → columns
  `Enhanced prompt` / `Enhanced completion` → +1,000 same-domain augmentation rows → Adaption's recipe: `Qwen/Qwen3.5-4B`,
  LoRA r=16 / alpha=32, 1 epoch, lr 5e-5 cosine, SFT, `train_on_inputs: false`. Quote: 10 credits (augmentation; training
  free via the account's AutoScientist voucher). On Launch, Adaption returned **"Training launch failed — this dataset is still
  being generated and evaluated"**. No credits were charged (balance 900 = 1,000 − 100 for the dataset). Training can only
  start once `rpg_gm_decision_engine` finishes generating.
- `server/providers/adaption.ts` is written against the documented Responses-style API but is **disabled** until a real endpoint
  is verified. The game never claims to run on a fine-tuned model.
- Held-out eval (`training/evaluation.jsonl`) and runner are ready to compare the fine-tune against the prompted Claude baseline.
