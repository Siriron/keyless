import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';

interface WalletCtx {
  account: string | null;
  connect: () => Promise<void>;
  hasWallet: boolean;
}

const Ctx = createContext<WalletCtx>({ account: null, connect: async () => {}, hasWallet: false });
export const useWallet = () => useContext(Ctx);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<string | null>(null);
  const eth = typeof window !== 'undefined' ? window.ethereum : undefined;

  useEffect(() => {
    if (!eth) return;
    eth
      .request({ method: 'eth_accounts' })
      .then((accounts: string[]) => {
        if (accounts[0]) setAccount(accounts[0]);
      })
      .catch(() => {});
    const onChange = (accounts: string[]) => setAccount(accounts[0] || null);
    if (eth.on) eth.on('accountsChanged', onChange);
    return () => {
      if (eth.removeListener) eth.removeListener('accountsChanged', onChange);
    };
  }, [eth]);

  const connect = useCallback(async () => {
    if (!eth) throw new Error('No wallet found.');
    const accounts: string[] = await eth.request({ method: 'eth_requestAccounts' });
    setAccount(accounts[0] || null);
  }, [eth]);

  return <Ctx.Provider value={{ account, connect, hasWallet: !!eth }}>{children}</Ctx.Provider>;
}
