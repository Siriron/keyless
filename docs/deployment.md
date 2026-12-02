# Deployment

Current StudioNet deployment: `0x2582C68CD7261E7F2e63E86E29F5ABeCC2EF77CF` (https://explorer-studio.genlayer.com/address/0x2582C68CD7261E7F2e63E86E29F5ABeCC2EF77CF).

1. Install the tools and run the checks:
   ```bash
   pip install "genlayer-test==0.29.2" genvm-linter
   genvm-lint download --version v0.2.16
   genvm-lint check contracts/keyless.py
   genvm-lint typecheck contracts/keyless.py
   pytest tests -q -p no:cacheprovider
   ```
2. Deploy `contracts/keyless.py` on StudioNet (studio.genlayer.com, Run and Debug or the CLI). The constructor takes no arguments.
3. Put the address in `src/config/chains.ts` as `CONTRACT_ADDRESS`.
4. `npm install && npm run build`, then deploy `dist/` (a `vercel.json` SPA rewrite is included).

## Testing status

93 direct-mode tests pass against the real contract with the web and the model mocked. They pin GenVM v0.2.16; unpinned, `genlayer-test` resolves GitHub's latest release, which can be an unpublished release candidate.

Proven: input validation, the quote gate, settlement amounts and recipients for every gap, the validator agreement rules (exact tier, citation re-verified by the validator, adjacent tiers with different payouts, invalid citations), HTTP 403/404/500 never reaching the model, malformed model output reverting, the stale exit, withdrawal, replay rejection, three consecutive cycles on one claim, and the clock parser. Not proven: real model behavior, real network behavior, real multi-node timing, how Studio surfaces transactions, wallet flows in the app.

StudioNet is a temporary test network: deployed addresses may not survive resets.

The in-app `/guide` uses pinned sample files from `github.com/Siriron/keyless-demo-sources` at commit `7bb5ccbf1261a8190997dd3e38d26944c3030ad6`.
