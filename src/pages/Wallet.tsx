import { useCallback, useEffect, useState } from 'react';
import { TxStatus, useTx } from '../components/Tx';
import { contractReady, friendlyError, read } from '../lib/chain';
import { gen } from '../lib/format';
import { useWallet } from '../lib/wallet';

export default function Wallet() {
  const { account, connect, hasWallet } = useWallet();
  const [bal, setBal] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const tx = useTx();

  const load = useCallback(async () => {
    if (!account || !contractReady()) return;
    try {
      const r = await read<{ pending_balance: number }>('get_pending_balance', [account]);
      setBal(r.pending_balance);
      setErr('');
    } catch (e) {
      setErr(friendlyError(e));
    }
  }, [account]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <h1>Your balance</h1>
      <p>
        Settlements credit a balance inside the contract. Withdrawing zeroes it first, then sends the transfer. Value
        leaving the contract is queued until the transaction finalizes, so a withdrawal can show as accepted before the
        funds arrive.
      </p>
      {!account ? (
        <button disabled={!hasWallet} onClick={() => connect().catch(() => {})}>Connect wallet</button>
      ) : (
        <div className="card">
          <p className="mono">{account}</p>
          <h2 style={{ marginTop: 0 }}>{bal === null ? '…' : `${gen(bal)} GEN`}</h2>
          {err && <div className="notice err">{err}</div>}
          <div className="row">
            <button className="accent" disabled={!bal} onClick={async () => { if (await tx.run('withdraw', [])) await load(); }}>
              Withdraw
            </button>
            <button className="secondary" onClick={load}>Refresh</button>
          </div>
        </div>
      )}
      <TxStatus state={tx.state} />
    </div>
  );
}
