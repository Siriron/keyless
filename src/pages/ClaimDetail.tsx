import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Ladder from '../components/Ladder';
import { StatusPill } from '../components/Bits';
import { TxStatus, useTx } from '../components/Tx';
import { contractReady, friendlyError, read } from '../lib/chain';
import { Claim, gen, OUTCOME_TEXT, norm, TIERS, toWei } from '../lib/format';
import { useWallet } from '../lib/wallet';

const TIMEOUT = 172800;

export default function ClaimDetail() {
  const { id } = useParams();
  const { account } = useWallet();
  const [claim, setClaim] = useState<Claim | null>(null);
  const [err, setErr] = useState('');
  const [quote, setQuote] = useState('');
  const [stake, setStake] = useState('');
  const tx = useTx();

  const load = useCallback(async () => {
    if (!contractReady() || !id || !/^\d+$/.test(id)) return;
    try {
      setClaim(await read<Claim>('get_claim', [BigInt(id)]));
      setErr('');
    } catch (e) {
      setErr(friendlyError(e));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!id || !/^\d+$/.test(id)) return <div className="notice err">Invalid claim id.</div>;
  if (err) return <div className="notice err">{err}</div>;
  if (!claim) return <p className="hint">{contractReady() ? 'Loading…' : 'Waiting for a deployed contract.'}</p>;

  const me = (account || '').toLowerCase();
  const isPublisher = me !== '' && me === claim.publisher;
  const minStakeWei = BigInt(Math.max(1, Math.floor(claim.stake / 10)));
  const nowS = Math.floor(Date.now() / 1000);
  const staleAt = claim.challenge_at + TIMEOUT;
  const canVoid = claim.status === 'challenged' && claim.challenge_at > 0 && nowS > staleAt;
  const q = norm(quote);

  const after = async (fn: string, args: any[], value: bigint = 0n) => {
    if (await tx.run(fn, args, value)) await load();
  };

  return (
    <div>
      <h1>Claim #{claim.claim_id} <StatusPill status={claim.status} /></h1>
      <div className="grid two">
        <dl className="kv card">
          <dt>Repository</dt><dd>{claim.repo}</dd>
          <dt>Commit</dt><dd className="mono">{claim.commit}</dd>
          <dt>File</dt><dd className="mono">{claim.path}</dd>
          <dt>Evidence</dt><dd><a href={claim.raw_url} target="_blank" rel="noreferrer">raw file at the pinned commit</a></dd>
          <dt>Declared rung</dt><dd>{claim.declared_tier} · {TIERS[claim.declared_tier]?.label}</dd>
          <dt>Stake</dt><dd>{gen(claim.stake)} GEN</dd>
          <dt>Publisher</dt><dd className="mono">{claim.publisher}</dd>
        </dl>
        <Ladder mark={claim.actual_tier !== '' ? Number(claim.actual_tier) : claim.declared_tier} />
      </div>

      {claim.challenger && (
        <div className="card">
          <h3>Last challenge</h3>
          <dl className="kv">
            <dt>Challenger</dt><dd className="mono">{claim.challenger}</dd>
            <dt>Quote</dt><dd className="mono">{claim.quote}</dd>
            {claim.status === 'challenged' && <><dt>Counter-stake</dt><dd>{gen(claim.challenge_stake)} GEN</dd></>}
            {claim.outcome && <><dt>Outcome</dt><dd><b>{claim.outcome}</b>. {OUTCOME_TEXT[claim.outcome]}</dd></>}
            {claim.actual_tier !== '' && <><dt>Judged rung</dt><dd>{claim.actual_tier} · {TIERS[Number(claim.actual_tier)]?.label}</dd></>}
            {claim.cited_line && <><dt>Deciding line</dt><dd className="mono">{claim.cited_line}</dd></>}
            {claim.reasoning_summary && <><dt>Reasoning</dt><dd>{claim.reasoning_summary}</dd></>}
            {claim.slash_bps > 0 && <><dt>Slash</dt><dd>{claim.slash_bps / 100}% of the publisher stake</dd></>}
          </dl>
        </div>
      )}

      {claim.status === 'active' && !isPublisher && (
        <div className="card">
          <h3>Challenge this claim</h3>
          <p className="hint">Paste a passage that really appears in the file. Whitespace differences are ignored.</p>
          <label htmlFor="q">Quoted passage (12 to 600 characters)</label>
          <textarea id="q" value={quote} onChange={(e) => setQuote(e.target.value)} />
          <label htmlFor="cs">Counter-stake (GEN)</label>
          <input id="cs" value={stake} onChange={(e) => setStake(e.target.value)} placeholder={gen(minStakeWei)} inputMode="decimal" />
          <div className="hint">Minimum {gen(minStakeWei)} GEN.</div>
          <p>
            <button
              className="accent"
              disabled={q.length < 12 || q.length > 600 || toWei(stake || gen(minStakeWei)) < minStakeWei}
              onClick={() => after('challenge', [BigInt(claim.claim_id), q], toWei(stake || gen(minStakeWei)))}
            >
              Challenge and stake
            </button>
          </p>
        </div>
      )}
      {claim.status === 'active' && isPublisher && (
        <div className="card">
          <h3>Publisher actions</h3>
          <p className="hint">Retiring returns your stake to your balance. It only works while the claim is not challenged.</p>
          <button className="secondary" onClick={() => after('retire_claim', [BigInt(claim.claim_id)])}>Retire claim</button>
        </div>
      )}
      {claim.status === 'challenged' && (
        <div className="card">
          <h3>Resolve</h3>
          <p>Anyone can trigger validators. They fetch the file, code checks the quote, and they place the passage on the ladder.</p>
          <div className="row">
            <button className="accent" onClick={() => after('resolve_challenge', [BigInt(claim.claim_id)])}>Resolve challenge</button>
            <button className="secondary" disabled={!canVoid} onClick={() => after('void_stale', [BigInt(claim.claim_id)])}>
              Close stale challenge
            </button>
          </div>
          <p className="hint">
            {canVoid
              ? 'The two-day window has passed. Closing returns the counter-stake.'
              : `Stale closing opens ${new Date(staleAt * 1000).toLocaleString()}.`}
          </p>
        </div>
      )}
      <TxStatus state={tx.state} />
      <p><button className="secondary small" onClick={load}>Refresh</button></p>
    </div>
  );
}
