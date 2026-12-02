# Contract reference

Runner `py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6`, stable v0.2 API.

| Method | Kind | Guards |
|---|---|---|
| `publish_claim(repo, commit, path, declared_tier)` | write, payable | valid repo, 40-hex commit, `.sol`/`.vy` path, tier 0 to 3, stake above zero, no active duplicate for the same repo, commit and path |
| `retire_claim(claim_id)` | write | publisher only, status `active`; credits the stake |
| `challenge(claim_id, quote)` | write, payable | status `active`, sender is not the publisher, normalized quote 12 to 600 characters, stake at least `max(1, stake // 10)` |
| `resolve_challenge(claim_id)` | write | status `challenged`; validator consensus |
| `void_stale(claim_id)` | write | status `challenged`, more than 172,800 seconds old, clock readable |
| `withdraw()` | write | balance above zero; zero first, then transfer |
| `get_claim`, `get_claim_id`, `list_claims`, `get_pending_balance`, `get_params`, `get_next_id` | view | JSON strings |

## Settlement table

| Gap (judged minus declared) | Slash of publisher stake |
|---|---|
| 1 | 30% |
| 2 | 60% |
| 3 | 85% |
| 4 | 100% |

Falsified: challenger is credited `challenger stake + slash`, publisher is credited `stake - slash`. Upheld or quote not in file: publisher is credited the challenger stake. Unclear, fetch failed, timed out: challenger is credited the challenger stake.

## Validator agreement

- `kind` must match exactly (`void`, `not_found`, `unclear`, `judged`).
- For `judged`: both tiers are integers 0 to 4 and must be **identical**. The tier selects the slash row (gap 1/2/3/4 = 30/60/85/100%), so adjacent tiers that pay differently never count as agreement. The reasoning summary must be at least 20 characters.
- Each validator fetches the pinned file itself, locates the quote itself, and checks that the leader's `cited_line` is a real passage of the window it fetched (at least 8 characters; required for tiers 1 to 4, and checked for tier 0 if present). A citation that is absent from the file, or present but outside the judged window, fails agreement. The same check runs in the leader, so an invalid citation reverts the round.
- The settlement amount is never an LLM output.

## Deliberate gaps

- `reasoning_summary` is length-checked only; `cited_line` is the check that ties the answer to the file.
- Exact tier agreement means a borderline passage can rotate leaders or end undetermined instead of settling on a guess; that is intended.
- One file per claim; inherited or external privileges are invisible unless quoted.
- Unclear and failed rounds return the challenger stake, so a challenger can retry.
- Time uses `_now_epoch_seconds()` (hand-parsed ISO string); no live cross-validator check of the clock was run.
