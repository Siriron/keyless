import { useCallback, useEffect, useState } from 'react';
import { ClaimTable } from '../components/Bits';
import { contractReady, friendlyError, read } from '../lib/chain';
import { ClaimRow } from '../lib/format';

export default function Claims() {
  const [rows, setRows] = useState<ClaimRow[] | null>(null);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [total, setTotal] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!contractReady()) return;
    setBusy(true);
    setErr('');
    try {
      const r = await read<{ claims: ClaimRow[] }>('list_claims', [1n, 50n]);
      setRows(r.claims);
      const n = await read<{ next_id: number }>('get_next_id');
      setTotal(n.next_id - 1);
    } catch (e) {
      setErr(friendlyError(e));
    }
    setBusy(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = rows ? rows.filter((r) => filter === 'all' || r.status === filter).reverse() : null;

  return (
    <div>
      <h1>Claims{total !== null && <span className="hint"> · {total} published</span>}</h1>
      <div className="row">
        <select style={{ width: 180 }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Status filter">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="challenged">Challenged</option>
          <option value="falsified">Falsified</option>
          <option value="retired">Retired</option>
        </select>
        <button className="secondary" disabled={busy} onClick={load}>{busy ? 'Loading…' : 'Refresh'}</button>
      </div>
      {err && <div className="notice err">{err}</div>}
      {shown ? <ClaimTable rows={shown} /> : <p className="hint">{contractReady() ? 'Loading…' : 'Waiting for a deployed contract.'}</p>}
      <p className="hint">The list shows the first 50 claims. It does not refresh on its own, to stay under StudioNet rate limits.</p>
    </div>
  );
}
