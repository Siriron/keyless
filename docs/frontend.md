# Frontend

React + Vite + `genlayer-js`. Routes: `/` overview, `/claims`, `/claim/:id`, `/new`, `/wallet`, `/guide`, `/docs`.

- Chain constants and the contract address live in `src/config/chains.ts`.
- Writes use the wallet address string as `account`, `provider: window.ethereum`, `ensureChain()` before every write, `value` always a bigint, and `waitForTransactionReceipt` with 120 retries at 4 s.
- A transaction counts as successful only when the receipt carries execution result `FINISHED_WITH_RETURN`. Results are shown as provisional and appealable. `UNDETERMINED`, `LEADER_TIMEOUT` and `VALIDATORS_TIMEOUT` are surfaced as failures; a polling timeout throws a distinct error with an explorer link.
- No list polling. Reads happen on load and on explicit refresh, to stay under StudioNet rate limits (HTTP 429 shows a visible message).
- Created claim IDs are looked up by `get_claim_id(repo, commit, path)`, never inferred from the global counter.
- Every contract method is reachable from the UI.

## Test guide (`/guide`)

Scenario dropdown with description and expected outcome; steps labelled by acting wallet (publisher, challenger, any); forms open pre-filled; a step turns done only when contract state shows its result; a run ID that can be resumed on the same device; refresh, new run and clear controls; a copyable log of action, status, execution result and transaction hash. Scenarios point at pinned files in `Siriron/keyless-demo-sources`.
