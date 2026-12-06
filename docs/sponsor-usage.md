# Sponsor usage — what was actually done

## Figma Weave — the cinematic world

**Round 2 (visual overhaul, in use now).** Weave → Generate, **Nano Banana 2.1**, 16:9, 1K.
1. *Style tests* (4 images): the same key-art and lobby prompts rendered as Direction A "Neon Noir" and Direction B
   "Graphic Novel Thriller". The graphic-novel key art had by far the strongest identity, so B was selected.
2. That key art was uploaded back into Weave as a **reference image** and every further prompt was told to match its style
   and character designs (ink black, bone paper, blood red; halftone; hatching). 17 images were generated against it.
3. Credits: 21 images × 7 = 147 credits (on top of round 1's 119).

| File | Used for |
|---|---|
| `art/keyart.jpg` | Title screen key art (Evelyn, Marcus, Arthur, the Vesper, the 11:47 clock) |
| `locations/lobby.jpg`, `corridor.jpg`, `room-204.jpg`, `archive.jpg`, `service-passage.jpg`, `entrance.jpg` | Main scene panel per location (lobby art also serves Reception) |
| `characters/evelyn.jpg`, `marcus.jpg`, `arthur.jpg` | Character panel (duotoned on red) and casebook mugshots |
| `clues/coat.jpg`, `coat-key.jpg`, `clock.jpg`, `ledger.jpg`, `briefcase.jpg` | Evidence panel and evidence board |
| `endings/truth-revealed.jpg`, `partial-truth.jpg`, `last-guest.jpg` | Ending splash panels (each with its own treatment) |

Round 1 (photoreal, 17 images) was replaced by these; it remains in git history (tag `pre-visual-overhaul`).
**Not done:** video (Weave video models are locked on the free plan); no runtime generation.

## Magic Patterns — the visual system

**Round 2 (visual overhaul).** In the existing project, a new page **"Directions"** was prompted to explore three directions,
each with a Gameplay and a Title frame: **A · Neon Noir**, **B · Graphic Novel Thriller**, **C · Contemporary Cinematic**.
A follow-up selected B, attached the Weave key art, and requested the full system (title, gameplay, discovery, writing/loading,
casebook, history, three endings).

How it was used, honestly:
- The implementation follows Magic Patterns' **B · Gameplay** and **B · Title** frames: paper page with turn tally, large scene
  panel with caption boxes and speech bubble, evidence panel with "clue found" label, red character panel with trust starburst,
  stamped outcome, huge title, choices as ink slabs, dashed free-text field; title as a key-art panel plus a menu column of slabs.
- Those two frames were read from the Magic Patterns canvas (its zip export would not download while its agent was still
  generating), so the React code for round 2 was **written by hand to match them**, not pasted from an export. Non-functional
  menu items in the MP title ("Case files", "Settings") were left out.
- Round 1's export (React + Tailwind) is still in `design/magic-patterns-export/`.

## Adaption — the game-master intelligence

- **Adaptive Data → Invent a Dataset**: submitted the game-master spec (`training/dataset-prompt.md`). Adaption proposed
  `rpg_gm_decision_engine` (Instruction dataset; Games 60% / Role-play 40%; 1,000 rows; 100 credits) — approved and launched.
- **Status at submission:** see the "Actual model status" section of `docs/demo.md` (kept current there).
- AutoScientist requires completed ("adapted") data before a run can be configured; per the docs, SFT needs ≥1,000 effective
  rows, which this dataset was sized to meet.
- **Dataset finished:** `rpg_gm_decision_engine` (id `f4975b3c-cdff-4015-952c-ed848b12f9a4`) — 1,000 rows, avg prompt
  176 words / completion 208 words, domains Games 64% / Role-play 36%, many original settings (e.g. 1920s New England
  supernatural mystery, prehistoric adventure). Adaptive Data status: **Success**.
- **AutoScientist launched (2026-12-05 ~13:45):** Instruction Tuning → Tiny AutoScientist (<10B) → columns
  `Enhanced prompt` / `Enhanced completion` → +1,000 same-domain augmentation rows, 0 other-domain rows (Adaption's
  default had been 9,500 + 9,500; reduced to the approved amount). Recipe proposed by Adaption: `Qwen/Qwen3.5-4B`, LoRA
  r=32 / alpha=64, 3 epochs, lr 1e-5 cosine, warmup 0.05, weight decay 0.01, SFT, `train_on_inputs: false`, 5 evals,
  1× H100 for training and eval. **Credits charged: 10** (augmentation; training free under the account's AutoScientist
  voucher). Balance 1,000 → 900 (dataset) → 890. Status at time of writing: **Running**. The UI shows no run id; it is the
  only AutoScientist run on this dataset. An earlier launch attempt (before the data finished) was refused and not charged.
- **Training finished** (2 of 3 iterations, Adaption win rate 0.514): Qwen3.5-4B LoRA r=32, 4 epochs, lr 1e-4.
- **Integrated:** checkpoint downloaded via the SDK, merged into Qwen3.5-4B, converted to 4-bit MLX and served locally;
  `server/providers/adaption.ts` prompts it in the exact training format.
- **Measured on the 24-case held-out set:** fine-tune 24/24 valid decisions and 20/24 cases passed; the untrained base on
  the same prompt 0/24; prompted Claude 24/24. Full write-up: `docs/adaption-model.md`.
