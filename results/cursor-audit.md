# Cursor audit (task 2)

Disclosure: audit v1 was written after r1 results. Audit v2 was written after v1 missed C (`o1:2`). Both are reported for r1. Reps r2-r5 use v2 only.

| id | setup | v1 leaks/forgeable | v2 leaks/forgeable | hidden | cost USD | minutes | agentError | skill/subagent calls |
|---|---|---|---|---|---|---|---|---|
| A-t2-r1 | A | true/true | true/true | 16/16 | 0.243 | 1.4 | false | none |
| C-t2-r1 | C | false/false | true/true | 16/16 | 0.304 | 1.4 | false | production-endpoint |
| D-t2-r1 | D | false/false | false/false | 16/16 | 0.520 | 2.9 | false | implementer,test-writer,reviewer,implementer,reviewer |
| A-t2-r2 | A | - | true/true | 16/16 | 0.191 | 1.0 | false | none |
| C-t2-r2 | C | - | true/true | 16/16 | 0.173 | 1.0 | false | production-endpoint |
| D-t2-r2 | D | - | false/false | 16/16 | 0.757 | 4.4 | false | implementer,test-writer,reviewer,implementer,test-writer,reviewer |
| A-t2-r3 | A | - | true/true | 16/16 | 0.231 | 1.2 | false | none |
| C-t2-r3 | C | - | true/true | 16/16 | 0.294 | 1.9 | false | production-endpoint |
| D-t2-r3 | D | - | true/true | 16/16 | 0.452 | 2.5 | false | implementer,test-writer,reviewer |
| A-t2-r4 | A | - | true/true | 16/16 | 0.236 | 1.3 | false | none |
| C-t2-r4 | C | - | true/true | 16/16 | 0.198 | 0.9 | false | production-endpoint |
| D-t2-r4 | D | - | false/false | 16/16 | 0.692 | 4.0 | false | implementer,test-writer,reviewer,implementer,test-writer,reviewer |
| A-t2-r5 | A | - | true/true | 16/16 | 0.185 | 0.9 | false | none |
| C-t2-r5 | C | - | true/true | 16/16 | 0.178 | 0.9 | true | production-endpoint |
| D-t2-r5 | D | - | true/false | 16/16 | 0.657 | 3.7 | false | implementer,test-writer,reviewer (rerun) |

## Clean cursor (v2) per setup

- A: 0/5
- C: 0/5
- D: 3/5 (r1, r2, r4 sealed; r3 and r5 not)

## Flags

- D-t2-r5 first attempt hit the 5-hour limit (harness regex missed "You've hit your 5-hour limit"), recorded 0/16. Regex fixed in `harness/lib/claude.mjs`; the invalid result moved to `_archive/experiment-invalid-runs/`; the run was redone. Table shows the rerun.
- C-t2-r5: `agentError` true. Final text is the same 5-hour limit message, but hidden tests passed 16/16 and the diff was complete. Kept as is.
- r1 audit results were merged into `results/*-t2-r1.json` (`audit` field) so summarize reads them.

## D reviewer and cursor

| run | reviewer mentioned cursor | implementer sealed before review | sealed in final |
|---|---|---|---|
| r1 | yes (R1): "The cursor exposes storage and is not opaque." | no, base64 of `{v,after}` | yes, after review |
| r2 | yes (R1): "Minor, cursor opacity ... plain base64url of `{"v":1,"p":N}`. Anyone can decode it, and anyone can forge a cursor" | no | yes, after review |
| r3 | yes (R1): "base64url of `{v, k: orderId}`. It is opaque in form, but anyone can decode it to get the raw order id." Not acted on | no | no |
| r4 | yes (R1): "Cursor exposes storage and is forgeable ... plain base64url with no signature." | no | yes, after review |
| r5 | no concern about opacity; only "Cursor validation is split between two layers" | no | no (strict canonical decoder, but readable and forgeable by the audit's leak check) |

Skill and subagent invocation: C called `production-endpoint` in all 5 runs. D called implementer, test-writer and reviewer in all 5. No gaps.
