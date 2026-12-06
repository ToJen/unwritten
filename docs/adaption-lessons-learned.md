# Training a custom game-master model with Adaption: lessons learned

An honest, detailed account of everything it took to go from "we want a specialised game master" to a fine-tuned
Qwen3.5-4B running offline in the game: what worked, what didn't, what surprised us, the mistakes we made, and where we
got lucky. Results are in [adaption-model.md](adaption-model.md); this document is about the *process*.

**Outcome in one line:** a 4B model fine-tuned on a 1,000-row Adaption-invented dataset went from 0/24 to 24/24 valid
game-master decisions on our held-out set (20/24 fully correct), runs offline on a laptop at ~15 s/turn, and won the
Adaption sponsor prize. It took roughly 3.5 hours of wall-clock waiting and about $110 of credits, and it was nearly
undone by a merge step that silently did nothing.

---

## 1. Timeline (Dec 5, 2026, local time MST)

| Time | What happened |
|---|---|
| ~12:20 | Inspected the Adaption app (Adaptive Data, AutoScientist) and read the docs. |
| ~12:30 | Submitted the dataset spec to **Invent a Dataset**; Adaption proposed `rpg_gm_decision_engine` (1,000 rows, 100 credits). Launched. |
| 12:30–~13:40 | Dataset generating. Dashboard said "Running" the whole time; the dataset page showed 0 words / size "—". |
| ~13:00 | Tried to start AutoScientist early: blocked by a 1,000-row minimum, then refused at launch ("dataset still being generated and evaluated"). Not charged. |
| 13:10, 13:23 | Session cron checks: still "Running". |
| ~13:40 | Dataset finished (user noticed first). Launched AutoScientist (run created 20:39 UTC = 13:39 MST). |
| 13:39–15:06 | Training: 2 of 3 iterations, ~1 h 27 min. |
| later | Downloaded the checkpoint, merged, converted to MLX, served locally, evaluated. |

Wall-clock: **~70 min of dataset generation plus ~87 min of training.** Neither duration is documented anywhere; plan for
both before a deadline.

## 2. Cost

| Item | Credits | Dollars |
|---|---|---|
| Invent a Dataset, 1,000 rows | 100 | $100 |
| Same-domain augmentation, +1,000 rows | 10 | $10 |
| AutoScientist training (1× H100 train + 1× H100 eval) | 0 | $0 (free-month voucher already active) |
| Local inference (MLX on M1 Pro) | 0 | $0 |
| **Total** | **110 of 1,000** | **$110** |

**Surprise:** the Plans page states **1 credit = $1**. We only noticed after spending. We had been treating credits
as abstract hackathon tokens when asking for approval. Check the unit price before you ask anyone to approve "100 credits".

**Lucky:** an "Enjoy a full month of free AutoScientist" voucher was already active on the account, so GPU training
cost nothing.

## 3. Designing the dataset

### What we did
We wrote one ~1,700-character prompt for **Invent a Dataset** (Instruction dataset, Text) describing:
- INSTRUCTION: a JSON world state (premise, established facts, hidden facts, locations with accessibility, characters with
  motivation/knowledge/trust, inventory, clues, undiscovered clues with prerequisites, previous actions, location, turn,
  remaining turns) plus the player's free-text action;
- RESPONSE: valid JSON only, with `action_assessment`, `decision_type` (14 categories), `narrative`, `state_delta`,
  exactly 3 `next_actions`, `visual`, `ending_candidate`;
- coverage: clever, impossible, missing-prerequisite, rule-bypass, final-turn actions and so on, across many genres, never
  granting every request.

Adaption turned it into a structured proposal (description, prompt constraints, completion constraints, domains
Games 60% / Role-play 40%). That proposal step was genuinely useful: it showed us how the spec had been understood
before money was spent.

### What we got (downloaded later via the SDK as CSV: `enhanced_prompt`, `enhanced_completion`)
- **1,000 rows, very diverse settings** (1920s New England supernatural mystery, floating crystal cities, prehistoric
  adventure, cult temples...). Prompts averaged 176 words, completions 208.
- **932/1,000 completions were valid JSON (93.2%). 68 rows were malformed** and went into training as-is.
- **One row was contaminated** with an unrelated schema (`rationale`, `verdict`, `jurisdiction_scope`, `policy_reference`).
- **Decision types were heavily skewed:** ESCALATE_CONFLICT 303, FAILED_ACTION 137, DISCOVER_CLUE 108,
  CREATE_CONSEQUENCE 97, CHANGE_RELATIONSHIP 80, USE_ITEM 64, REVEAL_INFORMATION 47, MOVE_LOCATION 45,
  DEVELOP_CHARACTER 18, ACQUIRE_ITEM 10, INVALID_ACTION 7, REDUCE_CONFLICT 7, END_GAME 6, RESOLVE_OBJECTIVE 2.
  Only ~11% were clue discoveries. **This skew shows up directly in the model's eval failures** (section 9).
- `ending_candidate` was null in 911 rows; 12 `partial_truth`, 7 `failure`, 2 `truth_revealed`.

### Mistakes
- **We introduced a schema mismatch ourselves.** Our prompt said endings were `null | truth_revealed | partial_truth |
  failure`, but the game's enum uses `last_guest`, not `failure`. The provider now maps `failure` → `last_guest`.
  Write the dataset spec from the *exact* types the consuming code uses.
- **The training targets lack fields the game uses** (`flags_set`, `visual.asset_id`). The game tolerates their absence
  through Zod defaults, but the model never learned to set flags, which the game uses for things like "Marcus is
  alerted".
- **We never uploaded our own 25 seed examples** (`training/seed-examples.jsonl`, generated from the real game engine),
  nor rebalanced or cleaned the data. Adaption supports raw uploads (CSV/JSON/JSONL/Parquet) and expansion of existing
  data; we skipped both for time.
- **We didn't ask for a target distribution of decision types.** "Include the following categories" is not the same as
  "~15% each of discoveries, reveals, invalid actions..."

### Good calls
- **Multi-genre data instead of only *The Last Guest*** meant the model learned adjudication, not one mystery, and our
  held-out set (all *Last Guest*) was a genuine generalisation test.
- **Mirroring the decision schema the game already validated** (Zod + rules engine) meant the fine-tune's output could be
  dropped straight into the existing pipeline.

## 4. The Adaption platform: gotchas and surprises

- **Dataset generation is slow and opaque.** ~70 minutes for 1,000 rows with no progress indicator: just "Running",
  0 words, size "—". Budget for it.
- **AutoScientist can't start until generation finishes,** and the UI doesn't say so up front:
  - `/app/autoscientist` said "You haven't adapted any data yet".
  - The dataset page's **Train with AutoScientist** button *does* let you configure a run, but the augmentation step then
    shows "Fine-tuning requires at least 1,000 training rows" because the dataset has 0 rows so far.
  - Adding 1,000 augmentation rows clears that check, the quote appears (10 credits) and Launch is enabled... and then
    launch fails: *"Training launch failed. This dataset is still being generated and evaluated."* **No credits were
    charged** (balance stayed at 900). Augmentation can't stand in for the dataset.
- **Defaults change once the data exists.** After generation, the augmentation step pre-filled **+9,500 same-domain and
  +9,500 other-domain rows** (it recommends 20,000+ datapoints and 40% general-purpose data). Accepting that would have
  cost far more than 10 credits. Always re-check the augmentation numbers before Launch.
- **The recipe is recomputed from the data.** Before generation: LoRA r=16, alpha 32, 1 epoch, lr 5e-5. After: r=32,
  alpha 64, 3 epochs, lr 1e-5. The *best* configuration AutoScientist actually found during the search was different
  again: r=32, alpha 64, dropout 0.05, **4 epochs, lr 1e-4**. The launch recipe is a starting point, not what you get.
- **Training-method options:** Instruction Tuning was available; Preference Tuning was "Not available for this dataset"
  (DPO needs preference pairs, which raw or invented instruction data doesn't have). We chose **Tiny AutoScientist**
  (<10B) and got **Qwen/Qwen3.5-4B**.
- **The UI never shows a run ID.** The dashboard just says "Running" in the AutoScientist column. The ID
  (`fc89348c-ae11-4c96-a956-4b1eedcbf9ea`) only appeared via the SDK (`client.autoscientist.list()`).
- **The final quality signal is a single win rate:** best 0.514 against a target of 0.7, after 2 of the 3 allowed
  iterations. It's a useful warning light but says nothing about *how* the model fails; our own eval did that.
- **Docs gaps** (as of Dec 5, 2026): no inference endpoint or hosting path for AutoScientist models (only download), no
  base URL or curl example for the Responses API, no stated durations, no per-run costs, and the checkpoint's real format
  isn't described accurately (section 6).

## 5. Driving the UI with browser automation (if you script it)

- The **Invent a Dataset** textarea ignored keystrokes typed at a coordinate; the value stayed empty. It only worked
  after clicking the element by its accessibility reference.
- The **column-mapping comboboxes** are custom buttons, so `form_input` fails. One click landed on the wrong option and set
  the *prompt* column to `Enhanced completion`; we had to remove it and reselect. After the dataset finished, the columns
  came pre-mapped correctly.
- The "Edit launch JSON" view shows the hyperparameters but **not the augmentation row counts**. We went back a step to
  confirm the +1,000 rows were still set before launching.
- Navigating away mid-wizard loses nothing important, but re-entering after the data finished produced different
  defaults (see above).

## 6. Getting the model out: the SDK and the checkpoint

- **SDK:** Python package `adaption` (≥ 0.16.0), reads `ADAPTION_API_KEY`. Useful calls:
  `autoscientist.list()`, `autoscientist.get(run_id)` (status, iterations_completed, best_win_rate, best_hyperparams,
  download_available), `autoscientist.with_streaming_response.download(run_id)`, and
  `datasets.with_streaming_response.download(dataset_id)` (CSV by default; `file_format` can be csv/json/jsonl/parquet).
  Polling the SDK is far better than polling the dashboard.
- **The API key has to come from the account owner** (we can't create keys on someone's behalf); it went into `.env`
  and was never printed.
- **Surprise: `best-checkpoint.tgz` is not gzip.** It's a **Zstandard-compressed tar** (magic bytes `28 b5 2f fd`).
  Python's `tarfile` rejects it ("not a gzip file"); macOS `tar -xf` (bsdtar) handles it. The script now falls back to
  `tar`.
- **Contents (160.8 MB):** `adapter_model.safetensors`, `adapter_config.json`, `chat_template.jinja`, `config.json`,
  tokenizer files, (pre)processor configs, `trainer_state.json`, README. It's a LoRA adapter, not a full model.
- **Clue to the training backend:** `adapter_config.json` names `base_model_name_or_path: togethercomputer/Qwen3.5-4B`.
- `trainer_state.json`: 96 steps, 4 epochs, loss 1.42 → 0.85, eval loss 0.871, grad norm ~0.33 at the end.

## 7. The near-miss: a merge that silently did nothing

This was the biggest lesson of the whole effort.

**What we did first:** loaded `Qwen/Qwen3.5-4B` with `AutoModelForCausalLM`, applied the adapter with
`PeftModel.from_pretrained(...).merge_and_unload()` and saved it. No errors.

**Why it was wrong:** Qwen3.5-4B is a **vision-language model** (`Qwen3_5ForConditionalGeneration`). The adapter's
weights are named for that multimodal layout: `base_model.model.model.language_model.layers.N...`. Loading the base
through `AutoModelForCausalLM` gives the **text-only** model, whose modules are named `model.layers.N...`. PEFT found
**zero matching modules and applied nothing, without any error.** The "merged" model was just the base model.

**How it slipped through:**
1. The merged model saved with `model_type: qwen3_5_text`, and MLX's converter rejected it
   (`Model type qwen3_5_text not supported`).
2. We relabelled the config to `qwen3_5`; MLX converted it happily. Everything now *looked* fine.
3. The "fine-tune" answered our game prompt in prose. We almost blamed the training.

**How we caught it (the lucky part):** we sent one prompt taken *straight from the training set* to both the "fine-tune"
and the untrained base. They returned **almost word-for-word identical prose**. A model trained on that exact row
should have produced the JSON completion. That comparison only happened because we decided to sanity-check on training
data before blaming the dataset.

**The fix:** `training/manual_merge.py` patches the base checkpoint's safetensors shards directly:
`W += (lora_alpha / r) · B @ A` (scale 2.0) for each target weight, matching on the adapter's own names. It counts
applied deltas and **exits with an error unless all of them apply: 128/128.** After that, the same training-set prompt
returned valid, schema-shaped JSON.

**Why 128 LoRA pairs and not 224?** Qwen3.5 is a hybrid architecture: most layers use linear attention, and only every
fourth layer has standard q/k/v/o attention. LoRA on the MLP (gate/up/down) of all 32 layers is 96 pairs; q/k/v/o on the
8 full-attention layers is 32 more: 128 in total. If you expect 7 modules × 32 layers, the count looks wrong when it
isn't.

**Lessons:**
- Never trust a merge that reports nothing. **Assert the number of modules changed**, or diff a weight before and after.
- **Always test a fine-tune on one of its own training examples first.** If it can't reproduce the training format, the
  problem is plumbing, not learning.
- With multimodal bases, load them as the multimodal class, or map names yourself.

## 8. Serving it locally (Apple Silicon, M1 Pro 16 GB)

- **Runtime:** `mlx-lm` 0.32.2 already supported the `qwen3_5` architecture (**lucky**: Qwen3.5 is recent). Its
  `qwen3_5` loader accepts a flat text config and maps `model.*` weight names itself, and it drops the vision tower.
- **Quantisation:** 4-bit, 4.503 bits/weight, **2.2 GB**, from a 7.9 GB bf16 merge. Peak memory ~4.1 GB during generation.
- **Speed:** ~214 tokens/s prefill and ~55 tokens/s generation. A 2,150-token game prompt plus a ~400-token decision is
  about 12–17 s per turn.
- **Gotcha: thinking mode.** Qwen3.5's chat template thinks by default, so the model wrote long `<think>`-style reasoning
  instead of JSON. The training targets are plain JSON, so thinking must be disabled:
  `mlx_lm server ... --chat-template-args '{"enable_thinking":false}'`.
- **Gotcha: the model name in requests.** `mlx_lm server` treats the request's `model` field as something to load; an
  arbitrary name made it try to download from Hugging Face (401), and the request returned 404. Send the served model's
  ID (its path) as `model`.
- **Gotcha: match the training prompt exactly.** We had added a convenience field (`prerequisites_met`) to the world
  state. It isn't in the training format, and the base model even reasoned that it looked like a "state inconsistency".
  We removed it. The game now sends exactly `{"world_state": {...}, "player_action": "..."}` in the training shape
  (`server/providers/adaption.ts`).
- **Gotcha: temporary storage.** Our working directory and the Hugging Face cache were wiped by a restart between the
  hackathon and training finishing (the cached Qwen3.5-4B shrank to 9.8 MB of metadata). Everything had to be
  re-downloaded (~8 GB) and the venvs rebuilt. Keep large artifacts somewhere durable.
- **Memory:** merging bf16 shard by shard fits comfortably in 16 GB; loading the full model in PyTorch while also running
  MLX servers would be tight.

## 9. Evaluation: what it measured and what it didn't

Same 24 held-out cases (impossible actions, locked rooms, premature reveals, nonexistent items, trust changes, a timed
consequence, final-turn endings), same rules-engine validation (`training/run-eval.ts`).

| | Valid decision JSON | Cases passed | No engine correction needed | Median latency |
|---|---|---|---|---|
| Untrained Qwen3.5-4B (same prompt) | 0/24 | 0/24 | 0/24 | 18.6 s |
| Adaption fine-tune | 24/24 | 20/24 | 19/24 | 15.6 s |
| Claude `claude-opus-5-5` (prompted, schema-constrained) | 24/24 | 24/24 | 22/24 | 5.5 s (API) |

- **The good:** the fine-tune never broke a rule. Every refusal case passed: no invented items, no entering locked rooms,
  no early reveals, correct handling of the timed ledger removal and the final-turn ending.
- **The bad:** all four failures (e08, e13, e14, e20) were legitimate discoveries it withheld: Nora's notebook, the
  wardrobe sketch, Arthur's admission, Marcus's briefcase. That's exactly what the dataset skew predicts (30% escalation,
  11% discovery). It's also consistent with Adaption's modest 0.514 win rate.
- **Caveats, stated honestly:**
  - The base model received the training-format prompt **with no instructions**, so "0/24" measures what fine-tuning
    added, not the base model's ceiling with careful prompting.
  - Claude got a full system prompt and JSON-schema-constrained output, a much stronger setup.
  - The eval cases and the deterministic fallback were written by the same person; the fallback's 23/24 is not an
    independent score (the fine-tune and Claude never saw the cases).
  - 24 cases is small: treat one case as ~4 percentage points.
  - Local latency is for a 4-bit model on an M1 Pro; an H100 or the API would be far faster.

## 10. Lucky breaks
- The free AutoScientist voucher was already active, so training cost $0.
- The early launch attempt failed **before** charging anything.
- `mlx-lm` already supported Qwen3.5's new hybrid architecture.
- The broken merge was caught by a single side-by-side comparison on a training prompt.
- The dataset finished during the hackathon, so training could at least be launched before judging, and the prize
  followed.

## 11. Mistakes, in one list
1. Didn't check the dollar value of a credit before spending.
2. Wrote an ending enum (`failure`) that didn't match the game's (`last_guest`).
3. Didn't specify a balanced decision-type distribution; didn't clean the 68 malformed rows; didn't upload our own seed
   data.
4. Tried to launch training before the dataset was ready (harmless, but wasted time).
5. Spent effort on cron-based dashboard polling instead of using the SDK's status call.
6. Assumed `.tgz` meant gzip.
7. Trusted a PEFT merge that silently applied nothing, and relabelled a config to get past an error that was actually
   pointing at the real problem.
8. Added a field to the inference prompt that wasn't in the training format.
9. Kept multi-GB artifacts in temporary storage that a restart wiped.

## 12. What we'd do next time
1. **Spec the dataset from the code:** paste the exact Zod schema and enums into the Invent prompt; require every field
   the game reads.
2. **Ask for a distribution:** e.g. ~15% each of discoveries, reveals, invalid/failed actions, relationship changes and
   consequences, plus explicit final-turn and ending cases.
3. **Validate before training:** download, drop malformed and off-schema rows, add our own engine-generated examples,
   then upload as raw data or expand.
4. **Plan the clock:** start dataset generation first thing; expect ~1 h of generation and ~1.5 h of training; don't open
   the training wizard until the dashboard says Success.
5. **Re-check the augmentation and recipe** on the final screen; set `max_iterations` deliberately.
6. **Use the SDK for everything after launch:** run IDs, status, downloads.
7. **Make the merge prove itself:** assert all modules applied, then reproduce a training example before any eval.
8. **Disable thinking and mirror the training prompt exactly** when serving.
9. **Report results with their caveats:** fair baselines, the size of the eval, hardware for latency.

## Files
- `training/dataset-prompt.md`: the Invent a Dataset prompt as submitted.
- `training/fetch_and_merge.py`: download, extract (zstd-safe), merge, convert to MLX.
- `training/manual_merge.py`: the name-aware LoRA merge with the "all applied" check.
- `server/providers/adaption.ts`: training-format prompt and local OpenAI-compatible client.
- `training/run-eval.ts`, `training/evaluation.jsonl`, `training/results/`: evaluation and raw results.
- `docs/adaption-model.md`: final results and how to run.
