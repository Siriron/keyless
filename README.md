<div align="center">

<img src="./public/favicon.svg" width="88" alt="Keyless logo" />

# Keyless

### Bonded privilege claims for smart-contract source files, judged by GenLayer validators.

<br />

![Status](https://img.shields.io/badge/status-deployed%20on%20StudioNet-yellow?style=flat-square)
![Network](https://img.shields.io/badge/network-StudioNet-blue?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)
![Stack](https://img.shields.io/badge/stack-React%20%2B%20Vite%20%2B%20GenVM-d9482b?style=flat-square)

<br />

**[Documentation](./docs/architecture.md)** &nbsp;·&nbsp; **[Smart Contract](./contracts/keyless.py)** &nbsp;·&nbsp; **[Tests](./tests)**

</div>

<br />

---

## What this is

A developer stakes GEN on one sentence about one Solidity or Vyper file at one full commit: no function in this file gives any privileged address more power than rung N of a five-rung ladder. Anyone can challenge by quoting a passage and counter-staking. Validators read the file at that commit and place the passage on the ladder, and a fixed table decides who gets what.

<br />

<div align="center">

| | |
|---|---|
| **Concept** | Bonded admin-power claims on a pinned source file |
| **Consensus need** | The publisher wants users to trust the claim; the challenger wants the stake. Neither controls the file, and a model's reading of code has to be agreed by independent validators |
| **Evidence source** | The file itself at an immutable commit, fetched from a URL built from validated identifiers |
| **Network** | StudioNet (temporary test network; see Status) |

</div>

<br />

---

## How it works

**Boundary.** Wallet action (publish or challenge) -> fetch the file at the pinned commit -> code checks the quote is in the file -> validators place the passage on the ladder -> agreement rule -> settlement table credits balances -> wallets withdraw.

- **Frontend owns:** forms, wallet connection, read views, the local test guide.
- **Contract owns:** claim and challenge state, identifier validation, the quote check, validator agreement, the settlement table, withdrawals, the stale-challenge exit.
- **External sources own:** the file. Validators re-fetch it and compare.

**Evidence sources:**

| Host | URL pattern | Fetch method | Deciding field |
|---|---|---|---|
| raw.githubusercontent.com | `/<owner>/<name>/<40-hex commit>/<path>.sol` or `.vy` | `web.get` | the quoted passage plus about 1,500 characters either side, and a deciding line that must exist in the file |

1. Publisher calls `publish_claim(repo, commit, path, declared_tier)` with a stake. Branches and tags are rejected; only a full 40-hex commit is accepted.
2. A different wallet calls `challenge(claim_id, quote)` with at least a tenth of the stake.
3. Anyone calls `resolve_challenge(claim_id)`. A quote that is not in the file loses by code, with no model call.
4. Settlement: gap of 1, 2, 3, 4 rungs moves 30, 60, 85, 100% of the publisher stake. At or below the declared rung, the publisher takes the challenger stake. Unclear, failed fetch or a two-day timeout returns the challenger stake.

<br />

<details>
<summary><b>The ladder</b></summary>
<br />

| Rung | Name | A privileged address can |
|---|---|---|
| 0 | none | nothing; permissionless or view logic |
| 1 | parameter | change bounded settings that cannot move, lock or dilute funds |
| 2 | pause | pause, block or blacklist user actions, not take funds |
| 3 | mint_or_upgrade | mint without a cap, swap implementation code, set uncapped fees |
| 4 | fund_control | transfer, withdraw or sweep user-held funds |

Rung 4 cannot be declared; it would promise nothing.

</details>

<br />

---

## Deployed contracts

<div align="center">

| Network | Address | Explorer |
|---|---|---|
| StudioNet | `0x2582C68CD7261E7F2e63E86E29F5ABeCC2EF77CF` | [View](https://explorer-studio.genlayer.com/address/0x2582C68CD7261E7F2e63E86E29F5ABeCC2EF77CF) |

StudioNet is a temporary test network: deployed addresses may not survive resets. The repository tests below are the proof of behavior, not the address.

</div>

<br />

---

## Quick start

```bash
npm install
npm run dev
```

Run the contract tests (they execute the real contract under the GenVM SDK in direct mode):

```bash
pip install "genlayer-test==0.29.2" genvm-linter
genvm-lint check contracts/keyless.py
genvm-lint typecheck contracts/keyless.py
pytest tests -q -p no:cacheprovider
```

The tests pin GenVM v0.2.16 (`sdk_version` in every deploy). Unpinned, `genlayer-test` resolves GitHub's latest GenVM release, which can be a release candidate whose bundle is not published.

Full deployment instructions: [`docs/deployment.md`](./docs/deployment.md)

<br />

---

## Project structure

```
contracts/keyless.py               The GenVM contract
tests/                             Direct-mode tests that execute the real contract
pytest.ini                         Makes unused test mocks fail the suite
.github/workflows/ci.yml           Lint, typecheck, tests and frontend build on every push
src/                               React + Vite app (claims, challenge, balance, /guide, /docs)
docs/                              architecture.md, deployment.md, contracts.md, frontend.md
LICENSE                            MIT
```

<br />

---

## Status

<div align="center">

![Tested](https://img.shields.io/badge/contract%20logic%20in%20direct%20mode-tested-brightgreen?style=flat-square)
![Untested](https://img.shields.io/badge/live%20StudioNet%20consensus-untested-yellow?style=flat-square)

</div>

93 direct-mode tests pass (`pytest tests -q -p no:cacheprovider`), plus `genvm-lint check` and `typecheck`, and the frontend builds. The tests run the real contract with the web and the model mocked: they prove validation, the quote gate, validator agreement (exact tier match, adjacent tiers with different payouts rejected, the leader's citation re-checked against the validator's own fetch), exact settlement amounts and recipients, the stale-challenge exit and the withdrawal path. Planted bugs (a `status_code` read, restoring the one-rung tolerance, dropping the citation check, a wrong payout) each fail the suite. They do not prove how real models judge code, real network behavior, real multi-node timing, or how Studio surfaces transactions. The contract is deployed on StudioNet but no live transaction has been verified by me, and the wallet flows in the app have not been exercised against a live network. The judge reads one file; privileges granted by an inherited contract elsewhere are invisible unless the quote shows them.

<br />

---

<div align="center">

Built on [GenLayer](https://genlayer.com) · Inspired by the idea of a bonded, challengeable list; the concept, contract and app are original.

</div>
