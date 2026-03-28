# Forex Trade Game

## Goal

Provide a lightweight browser game where a user trades a single forex pair and
learns the cost of poor position sizing.

## Entry point

- `app/index.html`

## Scope

- Simulate one market: EUR/USD
- Allow one open position at a time
- Support long and short trades
- Track cash, equity, open PnL, realized PnL, and margin usage
- End the session when equity reaches zero
- Reset the game without reloading the page

## Interaction model

- User enters a trade size in units
- User opens either a long or short position
- Price moves over time with drift and random volatility
- User closes the position to realize profit or loss
- User can restart after a margin call or an unprofitable session

## Validation hooks

- `window.render_game_to_text` returns the current game state in compact JSON
- `window.advanceTime(ms)` advances the simulation deterministically for testing
