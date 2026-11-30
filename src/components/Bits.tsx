import { Link } from 'react-router-dom';
import { ClaimRow, gen, short, TIERS } from '../lib/format';

export const StatusPill = ({ status }: { status: string }) => <span className={`pill ${status}`}>{status}</span>;

export function ClaimTable({ rows }: { rows: ClaimRow[] }) {
  if (rows.length === 0) return <p className="hint">No claims yet.</p>;
  return (
    <div style={{ overflowX: 'auto' }}>
      <table>
        <thead>
          <tr><th>#</th><th>File</th><th>Declared</th><th>Stake (GEN)</th><th>Status</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.claim_id}>
              <td><Link to={`/claim/${r.claim_id}`}>{r.claim_id}</Link></td>
              <td>
                <div>{r.repo}</div>
                <div className="mono hint">{r.path} @ {short(r.commit, 4)}</div>
              </td>
              <td>{r.declared_tier} · {TIERS[r.declared_tier]?.label}</td>
              <td>{gen(r.stake)}</td>
              <td><StatusPill status={r.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
