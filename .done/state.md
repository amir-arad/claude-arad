<!-- version: 6 -->
<!-- FORMAT CONTRACT (done plugin)
Written only by lib/state-write.mjs. Version stamp must match the value read before the run.
Snapshot is replaced every run. Watch list persists; each item: `- [ ] <text> (added YYYY-MM-DD; close when <condition>)`; tick and leave for one run, then state-write drops ticked items.
Next holds exactly one card.
-->
# State

## Snapshot 2026-10-11

| awaiting_gate | ready_review | ready_decide | ready_qa | ready_do | blockers |
|---|---|---|---|---|---|
| 0 | 0 | 0 | 1 | 2 | 0 |

Blockers: none
- installed done is now 0.6.0; this run used 0.6.0 rules
- starwards .done/ is at ../helios/starwards-design/.done (not ../starwards-design)
- no new commits/PRs/issues since 2026-10-11

## Watch list

- [x] Update installed done plugin to 0.6.0 (added 2026-10-11; close when the plugin cache has done/0.6.0)

## Next

M2.2 — Record the starwards init --from conversion in kb. First action: write kb/done-starwards-conversion.md from C:/workspace/helios/starwards-design/.done/ (log.md archive lines, plan.md vs product/hour-playbook.md): rows kept, rows dropped and why, effort, friction; link from kb/index.md.
