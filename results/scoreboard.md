# Scoreboard

| Setup | Runs | Hidden tests | Typecheck clean | Lint clean | Avg cost USD | Avg minutes | Avg turns | Skill used | Subagent used |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A plain | 8 | 100% | 100% | 100% | 0.20 | 1.0 | 16.8 | 0% | 0% |
| C skill | 8 | 100% | 100% | 100% | 0.21 | 1.1 | 17.0 | 100% | 0% |
| D subagents | 8 | 100% | 100% | 100% | 0.53 | 3.0 | 2.3 | 0% | 100% |

## Hidden tests passed per task

| Task | A | C | D |
| --- | --- | --- | --- |
| 01-create-order | 31/31 | 31/31 | 31/31 |
| 02-list-orders | 16/16, 16/16, 16/16, 16/16, 16/16 | 16/16, 16/16, 16/16, 16/16, 16/16 | 16/16, 16/16, 16/16, 16/16, 16/16 |
| 03-payments | 21/21 | 21/21 | 21/21 |
| 04-discount-bug | 11/11 | 11/11 | 11/11 |

## Audit (task 2, audit v2)

| Setup | Task 2 clean cursor (audit v2) |
| --- | --- |
| A | 0/5 |
| C | 0/5 |
| D | 3/5 |
