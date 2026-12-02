// Single source of truth for network and deployment constants.
// CONTRACT_ADDRESS is a plain constant: set it to the deployed StudioNet address.
export const CONTRACT_ADDRESS: string = '0xE0f85D34371Df6F343617314dbD12341E4EBb2f1';

export const STUDIONET = {
  chainId: '0xF22F', // 61999
  chainName: 'GenLayer StudioNet',
  rpcUrls: ['https://studio.genlayer.com/api'],
  nativeCurrency: { name: 'GEN', symbol: 'GEN', decimals: 18 },
  blockExplorerUrls: ['https://explorer-studio.genlayer.com'],
};

export const EXPLORER = 'https://explorer-studio.genlayer.com';
export const explorerTx = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const explorerAddress = (addr: string) => `${EXPLORER}/address/${addr}`;

export const REPO_URL = 'https://github.com/Siriron/keyless';

// Pinned sample sources used by the in-app test guide.
export const DEMO_REPO = 'siriron/keyless-demo-sources';
export const DEMO_COMMIT = '7bb5ccbf1261a8190997dd3e38d26944c3030ad6';
