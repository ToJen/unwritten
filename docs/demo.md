# Demo script — Unwritten: *The Last Guest* (≈4 minutes)

## Opening pitch (30 s)
Narrative games are limited by how many branches a studio can afford to write. Even games that promise meaningful choice
run on predefined paths. What if developers defined the world, its characters and its rules, and the story came from what
players do? We built **Unwritten**. Figma Weave created the cinematic world, Magic Patterns the interface, Adaption is training
the game master's specialised intelligence, and a game engine makes sure every decision has real, consistent consequences.

## Live steps
0. Turn the laptop volume up: the opening has narration, the storm ambience changes per room, and characters speak their speech-bubble lines. `M` mutes instantly.
1. `npm run dev`, open http://localhost:5180 (desktop, full screen). Title screen: Weave graphic-novel key art with storm flashes.
2. **Begin.** Read the opening: the receptionist says no one checked in; Nora's coat hangs behind the desk; clock at 11:47.
3. **Wow moment: ask the room for an action nobody wrote.** Good ones (the first three were verified against the live model during build):
   - *"Compare the coat on the hook with the photo of Nora on my phone, then check the pockets."* → finds the Room 204 key.
   - *"Ask Evelyn why the clock stopped at 11:47, and watch her hands while she answers."* → clock clue; Evelyn keeps touching a
     drawer. (Her hidden secret is the torn register page in that drawer: the model hints without revealing it.)
   - *"Cast a spell to reveal where Nora is hiding."* → **impossible**, costs a turn. The world keeps its rules.
   - *"Tell Marcus I know he works for Julian Graves."* → risky: if the game master marks Marcus as alerted, he goes for the ledger the following turn.
4. Open the **Casebook**: clues with Weave close-ups, "what you know" facts, places (locked/unlocked), trust bars, history.
5. Press `` ` `` for the **inspector**: provider, latency, what the engine applied, and anything it *rejected*.
6. Optional: tick **simulate model failure**, pick a choice → the deterministic fallback answers instantly, labelled as such.
7. Finish the game and show the **ending** screen (choices that shaped it, clues found, roads not taken). **Play again.**

### Fast winning line (for a "Truth Revealed" ending)
1. Examine Nora's coat → 2. Unlock Room 204 and search the wardrobe → 3. Show Arthur the sketch and tell him you're Nora's
friend → 4. Go down to the archive with Arthur and find ledger 1987-B → 5. Follow the sketch to the service passage.

## Sponsor explanations
- **Figma Weave:** all 17 images (locations, characters, clue close-ups, three endings) with one shared art direction. The
  visual resolver swaps the scene per location, discovered clue or character in focus.
- **Magic Patterns:** generated the full game UI across 11 states; we exported the React code and wired it to real state.
- **Adaption:** invented a 1,000-row, multi-genre game-master dataset from our decision schema; AutoScientist fine-tunes a
  small model on it. A 24-case held-out eval measures it against the prompted baseline.

## Fallback demo strategy
- No network or no API key: set `UNWRITTEN_DISABLE_LLM=1` (or leave the key empty). The game runs on the deterministic game
  master; say so. Stick to the suggested actions and the fast winning line, which it handles fully.
- Server restarted mid-demo: sessions persist in `data/sessions.json`; **Continue** on the title screen resumes.

## Actual model status (keep honest)
- Live game master in the app: **Claude `claude-opus-5-5`, prompted** (structured JSON output, effort low).
- Adaption: the dataset `rpg_gm_decision_engine` (invent id `f4975b3c-cdff-4015-952c-ed848b12f9a4`) was still generating ~50 min after launch; AutoScientist training had **not** been
  launched: the dataset had 0 completed rows ~75 min in, below the 1,000-row SFT minimum. A launch with +1,000 augmentation
  rows (Qwen3.5-4B, LoRA, quoted at 10 credits) was refused by Adaption until the dataset finishes; nothing was charged. **No fine-tuned model is used in the game.**

## Actual asset status
- 18 Weave images in use (graphic-novel style, generated against one key-art reference). No Weave video (paid feature on this account). No runtime image generation.
