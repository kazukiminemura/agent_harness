# Architecture

## Goal

`agent_harness` is a workspace for defining how agents should operate, what they
should optimize for, and how supporting documentation is organized.

## Current shape

- Documentation-first repository
- Top-level guidance files for shared engineering standards
- `docs/design-docs/` for design rationale
- `docs/product-specs/` for feature and workflow definitions
- `docs/exec-plans/` for active plans and technical debt tracking
- `app/index.html` for a self-contained browser-based forex trading game

## Expected evolution

When code is added, this file should document:

- major runtime components
- integration boundaries
- request and data flow
- operational dependencies

## Runtime components

- Static HTML entry point in `app/index.html`
- Canvas renderer for the market chart and game state
- In-page game loop and trading engine for price movement, account state, and
  position management
- Deterministic test hooks exposed as `window.render_game_to_text` and
  `window.advanceTime(ms)`
