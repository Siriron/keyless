import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { CONTRACT_ADDRESS, REPO_URL, explorerAddress } from './config/chains';
import { useWallet } from './lib/wallet';
import { short } from './lib/format';
import Home from './pages/Home';
import Claims from './pages/Claims';
import NewClaim from './pages/NewClaim';
import ClaimDetail from './pages/ClaimDetail';
import Wallet from './pages/Wallet';
import Guide from './pages/Guide';
import Docs from './pages/Docs';

function WalletButton() {
  const { account, connect, hasWallet } = useWallet();
  if (!hasWallet) return <span className="hint">No wallet detected</span>;
  if (account) return <span className="pill retired mono">{short(account, 4)}</span>;
  return (
    <button className="small" onClick={() => connect().catch(() => {})}>
      Connect wallet
    </button>
  );
}

function NotFound() {
  return (
    <div>
      <h1>Not found</h1>
      <p>That page does not exist.</p>
      <Link className="btn" to="/">Back to start</Link>
    </div>
  );
}

export default function App() {
  const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '');
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Link to="/" className="brand">
            <img src="/favicon.svg" alt="" />
            Keyless
          </Link>
          <nav>
            <NavLink to="/claims" className={navClass}>Claims</NavLink>
            <NavLink to="/new" className={navClass}>New claim</NavLink>
            <NavLink to="/wallet" className={navClass}>Balance</NavLink>
            <NavLink to="/guide" className={navClass}>Test guide</NavLink>
            <NavLink to="/docs" className={navClass}>Docs</NavLink>
          </nav>
          <WalletButton />
        </div>
      </header>
      <main>
        <div className="wrap">
          {CONTRACT_ADDRESS.length !== 42 && (
            <div className="notice">
              The contract address is not configured in this build yet, so reads and writes are disabled.
            </div>
          )}
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/claims" element={<Claims />} />
            <Route path="/new" element={<NewClaim />} />
            <Route path="/claim/:id" element={<ClaimDetail />} />
            <Route path="/wallet" element={<Wallet />} />
            <Route path="/guide" element={<Guide />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </main>
      <footer>
        <div className="wrap">
          Keyless runs on GenLayer StudioNet, a temporary test network: deployed addresses may not survive resets.
          The repository tests are the proof of behavior. ·{' '}
          <a href={REPO_URL} target="_blank" rel="noreferrer">Source</a>
          {CONTRACT_ADDRESS.length === 42 && (
            <>
              {' '}· <a href={explorerAddress(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">Contract</a>
            </>
          )}
        </div>
      </footer>
    </>
  );
}
