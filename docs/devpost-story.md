## Inspiration
Narrative games promise that your choices matter, but every path still has to be written, drawn and recorded by hand, so choices collapse into a few branches. We wanted a game where developers write the **world** (characters, secrets, rules) and the **story is written by what players actually do**.

## What it does
**Unwritten: The Last Guest** is a five-turn, graphic-novel mystery. Your friend Nora vanished at the storm-bound Vesper Hotel; the receptionist swears nobody checked in, yet Nora's coat hangs behind the desk and the clock has stopped at 11:47.

Each turn you pick one of three moves **or type anything at all**: "compare the coat with the photo on my phone", "ask Evelyn why her hand keeps going to that drawer", "cast a spell to find Nora". An AI game master judges the move (plausible, clever, risky, ineffective or impossible), decides what happens and writes the next comic panel. Clues unlock other clues, characters remember how you treated them (trust), alerting the wrong person starts a clock, and there are three endings: **Truth Revealed**, **Partial Truth** and **The Last Guest**. Every playthrough is different.

## How we built it
- **The game master never touches the game state directly.** Claude returns a structured JSON decision; a TypeScript **rules engine** validates every proposed change (does the room exist and is it unlocked? is the clue discoverable here and are its prerequisites met? may this secret be revealed yet?), clamps trust changes and decides endings. Invented items, locked doors and premature reveals are rejected, with one corrective retry. The hidden truth lives only on the server.
- A **deterministic fallback game master** keeps the game fully playable if the model is slow or offline.
- On a **24-case held-out test set** (impossible actions, locked rooms, premature reveals, nonexistent items), the prompted Claude game master passed **24/24**, with a median of ~5.5 s per turn.
- **Sound:** procedural Web Audio cues tied to real game events (paper page flips, evidence camera shutter, trust cues), per-room storm ambience, characters speaking their speech-bubble lines in local browser voices, and opening/ending narration rendered locally with Kokoro-82M. No paid audio APIs.
- React + TypeScript + Tailwind + Vite, with an Express server and Zod.

## Sponsor tools
- **Figma Weave** created **every image in the game**. We first rendered the same key art in two styles (neon noir vs. graphic novel), chose the graphic novel, then uploaded that key art back into Weave as a **reference** so all 18 assets (characters, locations, clue close-ups, three ending splashes) share one ink-black, bone and blood-red world.
- **Magic Patterns** explored **three visual directions** (Neon Noir, Graphic Novel Thriller, Contemporary Cinematic), each with a gameplay and a title screen. Its Graphic Novel frames set the comic-panel layout: caption boxes, speech bubbles, an evidence panel, a character panel with trust starbursts, stamped outcomes, and choices as ink slabs. (Our first version used its exported React directly; for the redesign the export was blocked while it generated, so we built the code to match its frames.)
- **Adaption** invented a **1,000-row, multi-genre game-master dataset** from our decision schema (world state + player action → validated JSON decision), and we launched an **AutoScientist fine-tune of Qwen3.5-4B (LoRA)** on it. It is still training as we submit: **the live game uses Claude**. The adapter and local-serving path (merge into Qwen3.5-4B, 4-bit MLX on a Mac) and the same 24-case evaluation are ready for when it lands.

## Challenges
- Making "type anything" fair: an LLM wants to say yes. The validating engine, explicit prerequisites and a held-out eval of impossible and rule-bending actions kept it honest.
- Visual identity: the first pass looked like a boutique-hotel website, so we threw it out for a graphic-novel system where the art *is* the layout.

## What we learned
Structured decisions plus a rules engine beat free-form storytelling: the model gets creative latitude in *what happens*, while the engine owns *what is true*.

## What's next
Swap in the Adaption fine-tune once it finishes and publish the comparison, add more scenarios on the same engine, and add live Weave image generation for unexpected moments.
