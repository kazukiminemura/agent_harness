# Minimal documentation structure

This repository keeps only the documents needed to explain product intent,
system shape, active planning, and core quality expectations.

## Core files

- `Agents.md`: entry point for documentation conventions
- `ARCHITECTURE.md`: system boundaries, major components, and key flows
- `DESIGN.md`: design principles and UI direction
- `FRONTEND.md`: frontend implementation rules
- `PLANS.md`: how work is planned and tracked
- `PRODUCT_SENSE.md`: product goals and user value
- `QUALITY_SCORE.md`: quality bar and review criteria
- `RELIABILITY.md`: reliability expectations and operational guardrails
- `SECURITY.md`: security baseline

## Docs directories

```text
docs/
├── design-docs/
│   ├── index.md
│   └── core-beliefs.md
├── exec-plans/
│   ├── active/
│   ├── completed/
│   └── tech-debt-tracker.md
└── product-specs/
    ├── index.md
    └── new-user-onboarding.md
```

## Rules

- Prefer adding to existing files before creating new top-level documents.
- Put detailed feature specs in `docs/product-specs/`.
- Put design rationale in `docs/design-docs/`.
- Track implementation work in `docs/exec-plans/`.
- Add generated or external reference docs only when they become necessary.
