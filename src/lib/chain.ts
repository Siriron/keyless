import { createClient } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';
import { TransactionStatus } from 'genlayer-js/types';
import { CONTRACT_ADDRESS, STUDIONET, explorerTx } from '../config/chains';

export class TimeoutError extends Error {
  txHash: string;
  isTimeout = true;
  constructor(hash: string) {
    super(
      `Consensus is taking longer than expected. Your transaction was submitted. Check it directly: ${explorerTx(hash)}`,
    );
    this.txHash = hash;
  }
}

export class ExecError extends Error {
  txHash: string;
  constructor(hash: string, detail: string) {
    super(`Transaction was accepted but execution did not succeed (${detail}).`);
    this.txHash = hash;
  }
}

export const contractReady = () => CONTRACT_ADDRESS.length === 42;
const addr = () => CONTRACT_ADDRESS as `0x${string}`;

let readClient: any = null;
function reader() {
  if (!readClient) readClient = createClient({ chain: studionet });
  return readClient;
}

export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes('429') || msg.includes('-32429')) {
    return 'StudioNet is rate-limiting this connection. Wait a minute and try again.';
  }
  if (msg.includes('user rejected') || msg.includes('User rejected')) return 'Request rejected in the wallet.';
  return msg;
}

export async function read<T = any>(functionName: string, args: any[] = []): Promise<T> {
  if (!contractReady()) throw new Error('Contract address is not configured yet.');
  const res = await reader().readContract({ address: addr(), functionName, args });
  return (typeof res === 'string' ? JSON.parse(res) : res) as T;
}

export async function ensureChain() {
  const eth = window.ethereum;
  if (!eth) return;
  try {
    await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: STUDIONET.chainId }] });
  } catch (err: any) {
    if (err && err.code === 4902) {
      await eth.request({ method: 'wallet_addEthereumChain', params: [STUDIONET] });
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: STUDIONET.chainId }] });
    } else if (err && err.code === -32002) {
      await new Promise((r) => setTimeout(r, 3000));
    } else {
      throw err;
    }
  }
}

export interface TxOutcome {
  hash: string;
  status: string;
  result: string;
}

export async function send(
  account: string,
  functionName: string,
  args: any[],
  value: bigint = 0n,
  onHash?: (hash: string) => void,
): Promise<TxOutcome> {
  if (!contractReady()) throw new Error('Contract address is not configured yet.');
  if (!window.ethereum) throw new Error('No wallet found. Install a browser wallet to send transactions.');
  await ensureChain();
  const client: any = createClient({
    chain: studionet,
    account: account as `0x${string}`,
    provider: window.ethereum,
  });
  if (typeof client.connect === 'function') {
    try {
      await client.connect('studionet');
    } catch {
      /* optional on some SDK versions */
    }
  }
  const hash = (await client.writeContract({ address: addr(), functionName, args, value })) as string;
  onHash?.(hash);
  let receipt: any;
  try {
    receipt = await client.waitForTransactionReceipt({
      hash,
      status: TransactionStatus.ACCEPTED,
      retries: 120,
      interval: 4000,
    });
  } catch (e) {
    throw new TimeoutError(hash);
  }
  const status = String(receipt?.statusName ?? 'ACCEPTED');
  const result = String(receipt?.txExecutionResultName ?? 'UNKNOWN');
  if (['UNDETERMINED', 'LEADER_TIMEOUT', 'VALIDATORS_TIMEOUT', 'CANCELED'].includes(status)) {
    throw new ExecError(hash, status);
  }
  if (result !== 'FINISHED_WITH_RETURN') throw new ExecError(hash, result);
  return { hash, status, result };
}
