import { useState } from 'react';
import { explorerTx } from '../config/chains';
import { friendlyError, send, TimeoutError } from '../lib/chain';
import { useWallet } from '../lib/wallet';

export interface TxState {
  phase: 'idle' | 'wallet' | 'pending' | 'accepted' | 'error';
  hash?: string;
  msg?: string;
}

export function useTx() {
  const { account, connect } = useWallet();
  const [state, setState] = useState<TxState>({ phase: 'idle' });

  async function run(fn: string, args: any[], value: bigint = 0n): Promise<boolean> {
    let who = account;
    try {
      if (!who) {
        await connect();
        const accts: string[] = await window.ethereum.request({ method: 'eth_accounts' });
        who = accts[0] || null;
      }
      if (!who) throw new Error('Connect a wallet first.');
      setState({ phase: 'wallet' });
      const out = await send(who, fn, args, value, (hash) => setState({ phase: 'pending', hash }));
      setState({ phase: 'accepted', hash: out.hash });
      return true;
    } catch (e: any) {
      setState({
        phase: 'error',
        hash: e instanceof TimeoutError || e?.txHash ? e.txHash : undefined,
        msg: friendlyError(e),
      });
      return false;
    }
  }
  return { state, run, reset: () => setState({ phase: 'idle' }) };
}

export function TxStatus({ state }: { state: TxState }) {
  if (state.phase === 'idle') return null;
  const link = state.hash ? (
    <>
      {' '}
      <a href={explorerTx(state.hash)} target="_blank" rel="noreferrer">View transaction</a>
    </>
  ) : null;
  if (state.phase === 'wallet') return <div className="notice">Waiting for the wallet…</div>;
  if (state.phase === 'pending')
    return (
      <div className="notice">
        Submitted. Consensus can take several minutes, especially when validators run a model.{link}
      </div>
    );
  if (state.phase === 'accepted')
    return (
      <div className="notice good">
        Accepted and executed. This result is provisional and appealable until the transaction finalizes.{link}
      </div>
    );
  return (
    <div className="notice err">
      {state.msg}
      {link}
    </div>
  );
}
