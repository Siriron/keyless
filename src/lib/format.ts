import { formatEther, parseEther } from 'viem';

export const TIERS = [
  { name: 'none', label: 'None', body: 'No privileged address is involved. Permissionless or view logic only.' },
  { name: 'parameter', label: 'Parameter', body: 'Privileged address can change bounded settings that cannot move, lock or dilute funds.' },
  { name: 'pause', label: 'Pause', body: 'Privileged address can pause, block or blacklist user actions but cannot take funds.' },
  { name: 'mint_or_upgrade', label: 'Mint or upgrade', body: 'Privileged address can mint without a cap, swap implementation code, or set uncapped fees.' },
  { name: 'fund_control', label: 'Fund control', body: 'Privileged address can transfer, withdraw or sweep user-held funds directly.' },
];

export const SLASH_BY_GAP: Record<number, number> = { 1: 30, 2: 60, 3: 85, 4: 100 };

export const gen = (wei: number | bigint | string) => {
  const s = formatEther(BigInt(wei));
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
};

export const toWei = (v: string): bigint => {
  try {
    return parseEther(v.trim() || '0');
  } catch {
    return 0n;
  }
};

export const short = (s: string, n = 6) => (s && s.length > 2 * n + 2 ? `${s.slice(0, n + 2)}…${s.slice(-n)}` : s);

export const norm = (s: string) => s.split(/\s+/).filter(Boolean).join(' ');

const NAME_OK = /^[A-Za-z0-9._-]+$/;
export function validRepo(repo: string): boolean {
  const parts = repo.trim().split('/');
  return parts.length === 2 && parts.every((p) => p.length > 0 && p !== '.' && p !== '..' && NAME_OK.test(p));
}
export const validCommit = (c: string) => /^[0-9a-f]{40}$/.test(c.trim().toLowerCase());
export function validPath(p: string): boolean {
  const t = p.trim();
  return (
    t.length > 0 &&
    t.length <= 200 &&
    !t.startsWith('/') &&
    !t.includes('//') &&
    !t.includes('..') &&
    /^[A-Za-z0-9._\-/]+$/.test(t) &&
    (t.endsWith('.sol') || t.endsWith('.vy'))
  );
}

export interface Claim {
  claim_id: number;
  publisher: string;
  repo: string;
  commit: string;
  path: string;
  declared_tier: number;
  stake: number;
  status: string;
  challenger: string;
  quote: string;
  challenge_stake: number;
  challenge_at: number;
  outcome: string;
  actual_tier: string;
  cited_line: string;
  reasoning_summary: string;
  slash_bps: number;
  raw_url: string;
}

export interface ClaimRow {
  claim_id: number;
  repo: string;
  commit: string;
  path: string;
  declared_tier: number;
  stake: number;
  status: string;
}

export const OUTCOME_TEXT: Record<string, string> = {
  falsified: 'Falsified: the passage sits above the declared tier. Stake slashed per the table.',
  upheld: 'Upheld: the passage is within the declared tier. Challenger stake went to the publisher.',
  quote_not_in_file: 'Quote not in file: decided by code. Challenger stake went to the publisher.',
  unclear: 'Unclear: validators could not place the passage. Challenger stake returned.',
  fetch_failed: 'Fetch failed: the file could not be read. Challenger stake returned.',
  timed_out: 'Timed out: nobody resolved in time. Challenger stake returned.',
};
