# Workflow

Work on every task in three delegated steps, using the project subagents:

1. `implementer`: writes the production code.
2. `test-writer`: adds tests for the change.
3. `reviewer`: reviews the full diff against its checklist and reports problems.

Fix every problem the reviewer reports, then ask the reviewer to check again once. Finish only when `npm run check` passes. End with a short summary of what changed.
