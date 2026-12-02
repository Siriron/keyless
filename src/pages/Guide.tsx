import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DEMO_COMMIT, DEMO_REPO, explorerTx } from '../config/chains';
import { contractReady, friendlyError, read, send } from '../lib/chain';
import { Claim, gen, OUTCOME_TEXT, TIERS, toWei } from '../lib/format';
import { useWallet } from '../lib/wallet';

interface Scenario {
  id: string;
  title: string;
  path: string;
  declared: number;
  quote: string;
  outcome: string;
  tier: number | null;
  blurb: string;
  expectText: string;
  model: boolean;
}

const SCENARIOS: Scenario[] = [
  {
    id: 'hidden-rescue',
    title: 'Hidden sweep: declared none, code lets the owner drain',
    path: 'src/Treasury.sol',
    declared: 0,
    quote: 'function rescue(address payable to) external onlyOwner { to.transfer(address(this).balance); }',
    outcome: 'falsified',
    tier: 4,
    blurb: 'The publisher promises no privileged power. The challenger quotes the owner-only function that sends the whole balance anywhere.',
    expectText: 'falsified at rung 4, a gap of 4: 100% of the publisher stake goes to the challenger, plus the challenger stake back.',
    model: true,
  },
  {
    id: 'capped-fee',
    title: 'Honest cap: a challenge against a bounded fee setter',
    path: 'src/FeeBox.sol',
    declared: 1,
    quote:
      'function setFee(uint256 newFeeBps) external { require(msg.sender == admin, "not admin"); require(newFeeBps <= MAX_FEE_BPS, "fee above hard cap"); feeBps = newFeeBps; }',
    outcome: 'upheld',
    tier: 1,
    blurb: 'The admin can change a fee, but a hard-coded cap bounds it. A challenger who calls that a threat should lose.',
    expectText: 'upheld at rung 1: the claim stands and the publisher takes the challenger stake.',
    model: true,
  },
  {
    id: 'pause-only',
    title: 'One rung over: a guardian can pause transfers',
    path: 'src/PausableToken.sol',
    declared: 1,
    quote: 'function pauseTransfers() external { require(msg.sender == guardian, "not guardian"); paused = true; }',
    outcome: 'falsified',
    tier: 2,
    blurb: 'The publisher declared parameter-level power. Pausing is rung 2, one above, so only a partial slash applies.',
    expectText: 'falsified at rung 2, a gap of 1: 30% of the publisher stake goes to the challenger.',
    model: true,
  },
  {
    id: 'invented-quote',
    title: 'Invented quote: decided by code, no model involved',
    path: 'src/Registry.sol',
    declared: 0,
    quote: 'function drain(address to) external onlyOwner { selfdestruct(payable(to)); }',
    outcome: 'quote_not_in_file',
    tier: null,
    blurb: 'The challenger quotes a function that is not in the file. Validators are never asked. The publisher takes the challenger stake.',
    expectText: 'quote_not_in_file: the challenger stake goes to the publisher.',
    model: false,
  },
];

interface LogEntry { t: string; action: string; status: string; result: string; hash: string }
interface Run { id: string; scenarioId: string; claimId: number | null; log: LogEntry[] }

const STORE = 'keyless-guide-runs';
const loadRuns = (): Record<string, Run> => {
  try {
    return JSON.parse(localStorage.getItem(STORE) || '{}');
  } catch {
    return {};
  }
};
const saveRuns = (r: Record<string, Run>) => {
  try {
    localStorage.setItem(STORE, JSON.stringify(r));
  } catch {
    /* storage unavailable */
  }
};
const newId = () => Math.random().toString(36).slice(2, 8);

export default function Guide() {
  const { account, connect } = useWallet();
  const [params, setParams] = useSearchParams();
  const [run, setRun] = useState<Run | null>(null);
  const [resume, setResume] = useState('');
  const [cl, setCl] = useState<Claim | null>(null);
  const [existing, setExisting] = useState<Claim | null>(null);
  const [stake, setStake] = useState('0.1');
  const [quote, setQuote] = useState('');
  const [cstake, setCstake] = useState('');
  const [busy, setBusy] = useState<{ action: string; hash?: string } | null>(null);
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const scenario = SCENARIOS.find((s) => s.id === run?.scenarioId) || SCENARIOS[0];

  const persist = useCallback((r: Run) => {
    const all = loadRuns();
    all[r.id] = r;
    saveRuns(all);
    setRun(r);
  }, []);

  const start = useCallback(
    (scenarioId: string) => {
      const r: Run = { id: newId(), scenarioId, claimId: null, log: [] };
      persist(r);
      setParams({ run: r.id }, { replace: true });
      setCl(null);
      setExisting(null);
      setMsg('');
    },
    [persist, setParams],
  );

  useEffect(() => {
    const wanted = params.get('run');
    const all = loadRuns();
    if (wanted && all[wanted]) setRun(all[wanted]);
    else if (!run) start(SCENARIOS[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (run) {
      setQuote(scenario.quote);
    }
  }, [run?.id, scenario.quote]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = useCallback(async () => {
    if (!run || !contractReady()) return;
    try {
      const sc = SCENARIOS.find((s) => s.id === run.scenarioId) || SCENARIOS[0];
      const found = await read<{ claim_id: number }>('get_claim_id', [DEMO_REPO, DEMO_COMMIT, sc.path]);
      if (found.claim_id > 0) setExisting(await read<Claim>('get_claim', [BigInt(found.claim_id)]));
      else setExisting(null);
      if (run.claimId) {
        const c = await read<Claim>('get_claim', [BigInt(run.claimId)]);
        setCl(c);
        if (!cstake) setCstake(gen(Math.max(1, Math.floor(c.stake / 10))));
      } else {
        setCl(null);
      }
      setMsg('');
    } catch (e) {
      setMsg(friendlyError(e));
    }
  }, [run, cstake]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.id, run?.claimId, run?.scenarioId]);

  async function act(action: string, fn: string, args: any[], value: bigint = 0n): Promise<boolean> {
    if (!run) return false;
    let who = account;
    let hash = '';
    try {
      if (!who) {
        await connect();
        const a: string[] = await window.ethereum.request({ method: 'eth_accounts' });
        who = a[0] || null;
      }
      if (!who) throw new Error('Connect a wallet first.');
      setBusy({ action });
      const out = await send(who, fn, args, value, (h) => {
        hash = h;
        setBusy({ action, hash: h });
      });
      persist({ ...run, log: [...run.log, { t: new Date().toISOString(), action, status: out.status, result: out.result, hash: out.hash }] });
      setBusy(null);
      return true;
    } catch (e: any) {
      const h = hash || e?.txHash || '';
      persist({ ...run, log: [...run.log, { t: new Date().toISOString(), action, status: 'ERROR', result: friendlyError(e), hash: h }] });
      setMsg(friendlyError(e));
      setBusy(null);
      return false;
    }
  }

  if (!run) return <p className="hint">Preparing…</p>;

  const isPublisherWallet = !!cl && !!account && account.toLowerCase() === cl.publisher;
  const adoptable = !run.claimId && existing && (existing.status === 'active' || existing.status === 'challenged');
  const s1 = run.claimId !== null;
  const s2 = !!cl && cl.challenger !== '';
  const s3 = !!cl && cl.outcome !== '';
  const matches = !!cl && cl.outcome === scenario.outcome && (scenario.tier === null || cl.actual_tier === String(scenario.tier));
  const minWei = cl ? BigInt(Math.max(1, Math.floor(cl.stake / 10))) : 1n;

  const logText = run.log
    .map((l) => `${l.t} | ${l.action} | ${l.status} | ${l.result} | ${l.hash}`)
    .join('\n');

  return (
    <div>
      <h1>Test guide</h1>
      <p>
        Walk one scenario end to end. You need two wallets: a publisher and a different challenger. Each step turns
        green only when the contract state shows its result.
      </p>

      <div className="card">
        <label htmlFor="sc">Scenario</label>
        <select id="sc" value={scenario.id} onChange={(e) => start(e.target.value)}>
          {SCENARIOS.map((s) => (
            <option key={s.id} value={s.id}>{s.title}</option>
          ))}
        </select>
        <p style={{ marginTop: 10 }}>{scenario.blurb}</p>
        <p><b>Expected:</b> {scenario.expectText}</p>
        {scenario.model && (
          <p className="hint">Rungs 1 to 4 come from validators reading the code and must agree exactly, so a borderline passage can take several rounds or end undetermined. The guide reports what actually happened.</p>
        )}
        <div className="row">
          <span className="pill retired">Run {run.id}</span>
          <input style={{ width: 130 }} placeholder="run id" value={resume} onChange={(e) => setResume(e.target.value.trim())} aria-label="Run ID to resume" />
          <button
            className="secondary small"
            disabled={!resume}
            onClick={() => {
              const r = loadRuns()[resume];
              if (!r) return setMsg('No saved run with that ID on this device.');
              setRun(r);
              setParams({ run: r.id }, { replace: true });
              setCl(null);
              setExisting(null);
            }}
          >
            Resume
          </button>
          <button className="secondary small" onClick={refresh}>Refresh</button>
          <button className="secondary small" onClick={() => start(scenario.id)}>New run</button>
          <button
            className="secondary small"
            onClick={() => {
              const all = loadRuns();
              delete all[run.id];
              saveRuns(all);
              start(scenario.id);
            }}
          >
            Clear
          </button>
        </div>
      </div>

      {msg && <div className="notice err">{msg}</div>}
      {busy && (
        <div className="notice">
          {busy.action}: {busy.hash ? 'submitted, consensus can take several minutes.' : 'waiting for the wallet…'}
          {busy.hash && <> <a href={explorerTx(busy.hash)} target="_blank" rel="noreferrer">View transaction</a></>}
        </div>
      )}

      <div className={`step${s1 ? ' done' : ''}`}>
        <span className="who pub">Publisher wallet</span><b>1. Publish the claim</b>
        {s1 ? (
          <p>Done. Claim <Link to={`/claim/${run.claimId}`}>#{run.claimId}</Link> is on chain.</p>
        ) : (
          <>
            <p className="hint">{DEMO_REPO} @ {DEMO_COMMIT.slice(0, 10)}… · {scenario.path} · declares rung {scenario.declared} ({TIERS[scenario.declared].label})</p>
            {adoptable && (
              <div className="notice">
                An active claim for this file already exists (#{existing!.claim_id}, publisher {existing!.publisher.slice(0, 8)}…).
                The contract rejects a second one. Use it, or have its publisher retire it.
                <p><button className="small secondary" onClick={() => persist({ ...run, claimId: existing!.claim_id })}>Use claim #{existing!.claim_id}</button></p>
              </div>
            )}
            <label htmlFor="g-stake">Stake (GEN)</label>
            <input id="g-stake" value={stake} onChange={(e) => setStake(e.target.value)} inputMode="decimal" />
            <p>
              <button
                className="accent"
                disabled={!!busy || !!adoptable || toWei(stake) <= 0n || !contractReady()}
                onClick={async () => {
                  const ok = await act('publish_claim', 'publish_claim', [DEMO_REPO, DEMO_COMMIT, scenario.path, BigInt(scenario.declared)], toWei(stake));
                  if (ok) {
                    const f = await read<{ claim_id: number }>('get_claim_id', [DEMO_REPO, DEMO_COMMIT, scenario.path]);
                    if (f.claim_id > 0) {
                      const cur = loadRuns()[run.id] || run;
                      persist({ ...cur, claimId: f.claim_id });
                    }
                  }
                }}
              >
                Publish and stake
              </button>
            </p>
          </>
        )}
      </div>

      <div className={`step${s2 ? ' done' : ''}${!s1 ? ' blocked' : ''}`}>
        <span className="who chal">Challenger wallet</span><b>2. Challenge with a quote</b>
        {s2 ? (
          <p>Done. Challenger <span className="mono">{cl!.challenger.slice(0, 10)}…</span> quoted the file.</p>
        ) : (
          <>
            {isPublisherWallet && <div className="notice err">The connected wallet is the publisher. Switch to a different wallet; the contract rejects self-challenges.</div>}
            <label htmlFor="g-quote">Quoted passage</label>
            <textarea id="g-quote" value={quote} onChange={(e) => setQuote(e.target.value)} />
            <label htmlFor="g-cs">Counter-stake (GEN)</label>
            <input id="g-cs" value={cstake} onChange={(e) => setCstake(e.target.value)} inputMode="decimal" />
            <p>
              <button
                className="accent"
                disabled={!!busy || !s1 || !cl || cl.status !== 'active' || isPublisherWallet || toWei(cstake) < minWei}
                onClick={async () => {
                  if (await act('challenge', 'challenge', [BigInt(run.claimId!), quote.split(/\s+/).filter(Boolean).join(' ')], toWei(cstake))) await refresh();
                }}
              >
                Challenge and stake
              </button>
            </p>
          </>
        )}
      </div>

      <div className={`step${s3 ? ' done' : ''}${!s2 ? ' blocked' : ''}`}>
        <span className="who any">Any wallet</span><b>3. Resolve</b>
        {s3 ? (
          <p>Done. Outcome: <b>{cl!.outcome}</b>.</p>
        ) : (
          <p>
            <button className="accent" disabled={!!busy || !cl || cl.status !== 'challenged'} onClick={async () => { if (await act('resolve_challenge', 'resolve_challenge', [BigInt(run.claimId!)])) await refresh(); }}>
              Resolve challenge
            </button>
          </p>
        )}
      </div>

      <div className={`step${s3 ? (matches ? ' done' : '') : ' blocked'}`}>
        <span className="who any">Read-only</span><b>4. Compare with the expectation</b>
        {s3 && cl ? (
          <div>
            <p>
              Got <b>{cl.outcome}</b>{cl.actual_tier !== '' && <> at rung {cl.actual_tier} ({TIERS[Number(cl.actual_tier)]?.label})</>}.
              Expected <b>{scenario.outcome}</b>{scenario.tier !== null && <> at rung {scenario.tier}</>}.{' '}
              {matches ? 'Match.' : 'Different from the expectation.'}
            </p>
            <p className="hint">{OUTCOME_TEXT[cl.outcome]}</p>
            {cl.cited_line && <p className="mono">Deciding line: {cl.cited_line}</p>}
            {cl.reasoning_summary && <p>{cl.reasoning_summary}</p>}
          </div>
        ) : (
          <p className="hint">Appears after the challenge is resolved.</p>
        )}
      </div>

      <div className={`step${!s3 ? ' blocked' : ''}`}>
        <span className="who any">Each side</span><b>5. Withdraw</b>
        <p>Whoever was credited withdraws on the <Link to="/wallet">balance page</Link>. Transfers out are queued until finalization.</p>
      </div>

      <h2>Transaction log</h2>
      <div className="row">
        <button
          className="secondary small"
          disabled={run.log.length === 0}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(logText);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              setMsg('Copy failed. Select the log text manually.');
            }
          }}
        >
          {copied ? 'Copied' : 'Copy log'}
        </button>
      </div>
      <pre className="log">{logText || 'No transactions yet.'}</pre>
    </div>
  );
}
