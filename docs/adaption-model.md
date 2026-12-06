# The Adaption-trained game master: what was trained, how it runs, how it scored

> Process, gotchas and mistakes: see [adaption-lessons-learned.md](adaption-lessons-learned.md).

## Training (Adaption AutoScientist)
- **Run:** `fc89348c-ae11-4c96-a956-4b1eedcbf9ea` on dataset `rpg_gm_decision_engine` (`f4975b3c-cdff-4015-952c-ed848b12f9a4`).
  1,000 Adaption-invented rows + 1,000 same-domain augmentation rows. 10 credits; training free under the account's voucher.
- **Status:** succeeded, completed 2026-12-05 22:06 UTC. 2 of 3 iterations. Adaption-reported best win rate **0.514**
  (target 0.70).
- **Best recipe:** `Qwen/Qwen3.5-4B`, LoRA r=32 / alpha=64 / dropout 0.05 on q,k,v,o,gate,up,down; 4 epochs; lr 1e-4 cosine
  (min ratio 0.1); warmup 0.06; weight decay 0.01; SFT, `train_on_inputs: false`.
- **Training curve** (`trainer_state.json`): loss 1.42 → 0.85 over 96 steps; final eval loss 0.871.

## Running it locally (Apple Silicon)
1. `training/fetch_and_merge.py <run_id> <workdir>`: downloads `best-checkpoint.tgz`, merges, converts to 4-bit MLX.
2. Serve: `python -m mlx_lm server --model <workdir>/mlx-4bit --port 8080 --chat-template-args '{"enable_thinking":false}'`
3. Point the game at it: `ADAPTION_LOCAL_URL=http://127.0.0.1:8080/v1` and `ADAPTION_LOCAL_MODEL=<served model id>` in `.env`.
   With these set, `auto` provider selection prefers the fine-tune; Claude and the rules engine remain fallbacks.

Gotchas found while integrating (all handled in the scripts):
- The checkpoint named `.tgz` is actually a **Zstandard**-compressed tar.
- The adapter targets the **multimodal** module names (`model.language_model.layers.*`). Merging with PEFT onto
  `AutoModelForCausalLM` (text-only names) **silently applies nothing**; the first "fine-tune" we tested produced almost
  word-for-word the base model's output. `training/manual_merge.py` patches the base shards directly
  (W += α/r · B·A, 128/128 modules applied).
- Qwen3.5 starts in thinking mode; the training targets are plain JSON, so thinking must be disabled in the chat template.
- The game prompts the model in the exact training shape: `{"world_state": {...}, "player_action": "..."}`
  (`server/providers/adaption.ts`).

## Held-out evaluation (24 cases, never trained on)
Same 24 cases, same engine validation, `training/run-eval.ts`. Local models ran 4-bit on an M1 Pro (16 GB).

| Game master | Prompt | Valid decision JSON | Cases passed | Proposals needing no engine correction | Median latency |
|---|---|---|---|---|---|
| Qwen3.5-4B **untrained base** | training-format prompt, no instructions | 0/24 | 0/24 | 0/24 | 18.6 s |
| Qwen3.5-4B **+ Adaption LoRA** | training-format prompt, no instructions | **24/24** | **20/24** | 19/24 | 15.6 s |
| Claude `claude-opus-5-5` (prompted) | full system prompt + JSON schema | 24/24 | 24/24 | 22/24 | 5.5 s (API) |

What it shows:
- **Fine-tuning taught the task format.** Given only the world state and the player's move, the base model writes prose
  and the fine-tune writes a complete, schema-valid game-master decision every time. Caveat: the base was not given format
  instructions; the comparison measures what the fine-tune learned, not the base model's ceiling under careful prompting.
- **It respects the rules.** Every refusal case passed: impossible actions, locked rooms, nonexistent items, premature
  reveals, the timed ledger removal and the final-turn ending.
- **Its misses are under-rewarding, not cheating.** The 4 failures (e08, e13, e14, e20) were legitimate discoveries it
  withheld: Nora's notebook, the wardrobe sketch, Arthur's admission, Marcus's briefcase. That matches the dataset's skew
  (30% `ESCALATE_CONFLICT`, ~11% `DISCOVER_CLUE`) and Adaption's modest 0.514 win rate.
- **Claude remains the stronger game master** (24/24, ~3× faster via API), and stays the default in the live game.
  The fine-tune is a 4B model that runs **fully offline on a laptop** at about 15 s per turn with no API cost.

Raw results: `training/results/eval-adaption-finetune.json`, `eval-qwen-base-untrained.json`, `eval-llm.json`.

## Next steps
- Rebalance the dataset towards `DISCOVER_CLUE` / `REVEAL_INFORMATION` and drop the ~7% malformed rows, then retrain.
- Add the game's own seed examples (`training/seed-examples.jsonl`) to the training mix.
