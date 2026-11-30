# Architecture

**Boundary.** Wallet action -> fetch the file at the pinned commit -> code verifies the quote -> validators place the passage on the ladder -> agreement rule -> settlement table -> pull-based withdrawal.

| Layer | Owns |
|---|---|
| Frontend (`src/`) | forms, wallet connection, read views, local test-guide runs |
| Contract (`contracts/keyless.py`) | claims, challenges, identifier validation, quote check, validator agreement, settlement table, withdrawals, stale exit |
| External source | the file, read from `raw.githubusercontent.com/<owner>/<name>/<commit>/<path>` |

## Evidence

| Host | URL pattern | Fetch | Deciding field |
|---|---|---|---|
| raw.githubusercontent.com | `/owner/name/<40-hex>/path.sol` or `.vy` | `gl.nondet.web.get` | quoted passage plus about 1,500 characters either side; the deciding line must be a substring of the file |

The URL is never supplied by a user. Repo is `owner/name` with a restricted character set, the commit is a full 40-hex hash, the path ends in `.sol` or `.vy` and cannot contain `..`, `//` or a leading `/`. Responses with status 400 or above, empty bodies, unreachable hosts and files over 400,000 characters resolve as `fetch_failed`.

## Decision flow in `resolve_challenge`

1. Fetch the file. Failure gives `void`.
2. Normalize whitespace in the file and the quote. If the quote is not a substring, `not_found`. No model call.
3. Build a prompt from a fixed charter, the quote and the surrounding window, both wrapped as untrusted data.
4. The model returns `tier` (0 to 4 or `unclear`), `cited_line` and `reasoning_summary`. For tiers 1 to 4 the cited line must be a substring of the file or the leader raises.
5. Validators re-run the same function and compare (see `contracts.md`).
6. Code compares the agreed rung with the declared tier and credits balances from the table.

## Verdict trace

| Value | Produced by |
|---|---|
| `void` | fetch failure branch, oversized file branch |
| `not_found` | quote substring check |
| `unclear` | model answer `unclear` |
| `judged` 0 to 4 | model answer, subject to the cited-line check for 1 to 4 |

## Funds

Credits are written to `pending_balance` keyed by lowercase address. `withdraw()` reads the balance, writes zero, then calls `emit_transfer`. Every stake has an exit: retire (publisher, while unchallenged), resolve, or `void_stale` after 172,800 seconds.
