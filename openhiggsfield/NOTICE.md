# Open Studio

A copy of [Open Generative AI](https://github.com/Anil-matcha/Open-Higgsfield-AI) by Anil Chandra
Naidu Matcha and contributors (MIT licence, see `LICENSE`), taken from upstream commit `b00e826`.

What changed here:

- Only the Image and Video studios are offered. The others need the upstream's paid cloud.
- "Your GPU" (the desktop app's local engines upstream) now runs on your AI machine. The site
  turns it on and off (with the GPU chooser) and the studios send jobs straight to it
  (`src/lib/orbitMachine.js`, `src/lib/localInferenceClient.js`, `src/lib/localModels.js`).
- A new top bar (`src/components/Header.js`, `src/components/MachinePill.js`) in Orbit 0.6's colours.
- Desktop-only settings (engine downloads) were removed.

Built into `public/open` by `scripts/build-open.mjs` and served at `/open/`.
