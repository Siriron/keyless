import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Ladder from '../components/Ladder';
import { ClaimTable } from '../components/Bits';
import { contractReady, friendlyError, read } from '../lib/chain';
import { ClaimRow, SLASH_BY_GAP } from '../lib/format';

export default function Home() {
  const [rows, setRows] = useState<ClaimRow[] | null>(null);
  const [err, setErr] = useState('');
  const [hours, setHours] = useState<number | null>(null);

  useEffect(() => {
    if (!contractReady()) return;
    read<{ challenge_timeout_seconds: number }>('get_params')
      .then((p) => setHours(Math.round(p.challenge_timeout_seconds / 3600)))
      .catch(() => {});
    read<{ claims: ClaimRow[] }>('list_claims', [1n, 6n])
      .then((r) => setRows(r.claims))
      .catch((e) => setErr(friendlyError(e)));
  }, []);

  return (
    <div>
      <section className="hero">
        <h1>Stake on what the admin key can do.</h1>
        <p className="lead">
          A publisher bonds GEN on one sentence about one Solidity or Vyper file at one commit: no privileged address
          gets more power than rung N. Anyone can challenge with a quote. Validators read the file at that commit and
          place the passage on the ladder. A fixed table, not a model, moves the money.
        </p>
        <div className="row">
          <Link className="btn accent" to="/new">Publish a claim</Link>
          <Link className="btn secondary" to="/claims">Browse claims</Link>
          <Link className="btn secondary" to="/guide">Run the test guide</Link>
        </div>
      </section>

      <h2>The ladder</h2>
      <p>Every claim names the highest rung it promises. A challenge succeeds when the quoted code sits above it.</p>
      <Ladder />

      <h2>What the gap costs</h2>
      <table>
        <thead><tr><th>Rungs over the declared tier</th><th>Share of the publisher stake that moves</th></tr></thead>
        <tbody>
          {Object.entries(SLASH_BY_GAP).map(([gap, pct]) => (
            <tr key={gap}><td>{gap}</td><td>{pct}% to the challenger, the rest back to the publisher</td></tr>
          ))}
        </tbody>
      </table>

      <h2>How a claim lives</h2>
      <ol className="steps">
        <li><div><b>Publish.</b> Repo, a full 40-hex commit, a .sol or .vy path, a declared rung and a stake. The evidence URL is built from those parts; nobody supplies a link.</div></li>
        <li><div><b>Challenge.</b> A different wallet quotes a passage of the file and counter-stakes at least a tenth of the claim stake.</div></li>
        <li><div><b>Resolve.</b> Anyone triggers it. Code checks the quote is really in the file. Validators answer one question: which rung does this passage confer, and which line proves it.</div></li>
        <li><div><b>Settle.</b> Balances are credited from the table. Each wallet withdraws its own. A stuck challenge can be closed by anyone after {hours ?? 48} hours and both sides keep their money.</div></li>
      </ol>

      <h2>Latest claims</h2>
      {err && <div className="notice err">{err}</div>}
      {rows ? <ClaimTable rows={rows} /> : <p className="hint">{contractReady() ? 'Loading…' : 'Waiting for a deployed contract.'}</p>}
    </div>
  );
}
