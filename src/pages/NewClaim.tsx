import { useState } from 'react';
import { Link } from 'react-router-dom';
import Ladder from '../components/Ladder';
import { TxStatus, useTx } from '../components/Tx';
import { contractReady, read } from '../lib/chain';
import { TIERS, toWei, validCommit, validPath, validRepo } from '../lib/format';

export default function NewClaim() {
  const [repo, setRepo] = useState('');
  const [commit, setCommit] = useState('');
  const [path, setPath] = useState('');
  const [tier, setTier] = useState(1);
  const [stake, setStake] = useState('0.1');
  const [newId, setNewId] = useState<number | null>(null);
  const { state, run } = useTx();

  const r = repo.trim().toLowerCase();
  const c = commit.trim().toLowerCase();
  const p = path.trim();
  const wei = toWei(stake);
  const problems: string[] = [];
  if (!validRepo(r)) problems.push('Repo must look like owner/name.');
  if (!validCommit(c)) problems.push('Commit must be the full 40-character hex hash. Branches and tags are rejected.');
  if (!validPath(p)) problems.push('Path must end in .sol or .vy and contain no "..".');
  if (wei <= 0n) problems.push('Stake must be above zero.');

  async function submit() {
    setNewId(null);
    const ok = await run('publish_claim', [r, c, p, BigInt(tier)], wei);
    if (ok && contractReady()) {
      const res = await read<{ claim_id: number }>('get_claim_id', [r, c, p]);
      if (res.claim_id > 0) setNewId(res.claim_id);
    }
  }

  return (
    <div>
      <h1>Publish a claim</h1>
      <p>
        You are saying: no function in this file gives any privileged address more power than the rung you pick.
        If someone quotes code that sits higher, part of your stake moves to them.
      </p>
      <div className="grid two">
        <div>
          <label htmlFor="repo">Repository</label>
          <input id="repo" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="owner/name" />
          <label htmlFor="commit">Commit (full 40-hex)</label>
          <input id="commit" value={commit} onChange={(e) => setCommit(e.target.value)} placeholder="3f9a…" />
          <label htmlFor="path">File path</label>
          <input id="path" value={path} onChange={(e) => setPath(e.target.value)} placeholder="src/Vault.sol" />
          <label htmlFor="tier">Declared rung</label>
          <select id="tier" value={tier} onChange={(e) => setTier(Number(e.target.value))}>
            {TIERS.slice(0, 4).map((t, i) => (
              <option key={t.name} value={i}>{i} · {t.label}</option>
            ))}
          </select>
          <div className="hint">Rung 4 cannot be declared; it would promise nothing.</div>
          <label htmlFor="stake">Stake (GEN)</label>
          <input id="stake" value={stake} onChange={(e) => setStake(e.target.value)} inputMode="decimal" />
          <div className="hint">A challenger must counter-stake at least a tenth of this.</div>
        </div>
        <Ladder mark={tier} />
      </div>
      {problems.length > 0 && (r || c || p) && (
        <div className="notice">{problems.map((x) => <div key={x}>{x}</div>)}</div>
      )}
      <p className="row" style={{ marginTop: 16 }}>
        <button className="accent" disabled={problems.length > 0 || !contractReady()} onClick={submit}>
          Publish and stake
        </button>
      </p>
      <TxStatus state={state} />
      {newId && (
        <div className="notice good">
          Claim created: <Link to={`/claim/${newId}`}>open claim #{newId}</Link>
        </div>
      )}
    </div>
  );
}
