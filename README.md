# Experiment: Skills vs Subagents for production-grade code

**Question:** Which Claude Code setup produces the most production-ready code, at what cost?

## Layout
- `app/`: base repo (public on GitHub as `orders-api`). Fastify + Zod + Vitest, strict TS.
- `tasks/`: 4 task specs given to every setup (step 2)
- `hidden-tests/`: acceptance tests the agent never sees during a run (step 2)
- `setups/`: A–E configs (CLAUDE.md, skill, subagents) (step 3)
- `harness/`: run + scoring scripts (step 4)
- `results/`: raw JSON per run + scoreboard

## Setups
| | Setup | Run in v1 |
|---|---|---|
| A | Plain prompt only | yes |
| B | CLAUDE.md with conventions | later |
| C | "production-endpoint" skill | yes |
| D | Subagents: implementer + test-writer + reviewer (workflow in CLAUDE.md) | yes |
| E | Skill + reviewer subagent | later |

C and D carry the same production checklist (skill body and reviewer prompt), so only the mechanism differs.

## Tasks
1. `POST /orders` with validation
2. `GET /orders` cursor pagination
3. Idempotent `POST /orders/:id/payments`
4. Bug fix + refactor: discounted orders are overcharged (seeded bug in `pricing.ts`)

## Metrics per run
Hidden tests passed · typecheck/lint errors · security findings · quality rubric · tokens/cost · wall time · Stan's review minutes

## Results
Write-up in LinkedIn Issue #2 of The Practitioner's Log: [LINK TO BE ADDED]. Raw per-run data is in `results/`.

## Running
See `handoffs/experiment-harness.md` at the repo root. Short version: `node harness/preflight.mjs`, then `caffeinate -dimsu node harness/run.mjs`, then `node harness/summarize.mjs`. Results land in `results/` (JSON and patch per run, plus `scoreboard.md`).

## Recording (YouTube)
OBS: terminal + diff side by side, same theme/font for all runs. Show task prompt on screen before each run. Facecam for intro, reveal, takeaways.

## Constraints
Claude Pro plan: 20 runs spread over 2–3 days. One run per setup per task. Report as field notes, not a benchmark.
