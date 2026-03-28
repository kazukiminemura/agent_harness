Original prompt: create forex trade game

- Implemented a standalone `app/index.html` forex trading game with a canvas chart, buy/sell controls, account state, one-position limit, leverage-based margin, and reset flow.
- Added `window.render_game_to_text` and `window.advanceTime(ms)` for deterministic automated validation.
- Documented the new app surface in `Readme.md`, `ARCHITECTURE.md`, and `docs/product-specs/`.
- Added an active execution plan for the feature under `docs/exec-plans/active/`.
- Moved the browser entry point from the repo root to `app/index.html` and updated the docs to match.
- Validation notes:
- Parsed the embedded game script successfully with Node.
- Ran stubbed-DOM scenario checks for initial load, profitable long, losing short with reset, and margin call. All returned `success: true`.
- Browser screenshot validation was attempted with headless Edge, but this environment blocked usable output from that path.
