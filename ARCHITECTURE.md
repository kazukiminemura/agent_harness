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

## Expected evolution

When code is added, this file should document:

- major runtime components
- integration boundaries
- request and data flow
- operational dependencies
