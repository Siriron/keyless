import Ladder from '../components/Ladder';
import { CONTRACT_ADDRESS, REPO_URL, explorerAddress } from '../config/chains';

const sections = [
  ['overview', 'Overview'],
  ['how', 'How it works'],
  ['architecture', 'Architecture'],
  ['contract', 'Smart contract'],
  ['api', 'API reference'],
  ['faq', 'FAQ'],
];

export default function Docs() {
  return (
    <div>
      <h1>Docs</h1>
      <p className="row">{sections.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}</p>

      <h2 id="overview">Overview</h2>
      <p>
        Keyless lets a developer put money behind one claim: at this exact commit, no function in this file gives any
        privileged address more power than rung N of a five-rung ladder. Users get something to check that is more
        specific than an audit badge. Challengers get paid for finding the line that breaks the promise.
      </p>
      <Ladder />
      <p style={{ marginTop: 12 }}>
        A privileged address is any address that is not an arbitrary caller: an owner, admin, role holder, guardian,
        governance or multisig. Rung 4 cannot be declared because it would promise nothing.
      </p>

      <h2 id="how">How it works</h2>
      <ol className="steps">
        <li><div>The publisher calls <code>publish_claim</code> with repo, full commit, path and a declared rung, and attaches a stake.</div></li>
        <li><div>A different wallet calls <code>challenge</code> with a quoted passage and a counter-stake of at least a tenth of the claim stake.</div></li>
        <li><div>Anyone calls <code>resolve_challenge</code>. Validators fetch the file, code verifies the quote, and validators place it on the ladder.</div></li>
        <li><div>Code compares the rung to the declared tier and credits balances from a fixed table. Wallets call <code>withdraw</code>.</div></li>
      </ol>
      <table>
        <thead><tr><th>Outcome</th><th>Cause</th><th>Money</th></tr></thead>
        <tbody>
          <tr><td>falsified</td><td>judged rung above declared</td><td>publisher stake split by gap: 30 / 60 / 85 / 100%. Challenger gets own stake plus its share.</td></tr>
          <tr><td>upheld</td><td>judged rung at or below declared</td><td>publisher takes the challenger stake</td></tr>
          <tr><td>quote_not_in_file</td><td>normalized quote is not in the normalized file (code)</td><td>publisher takes the challenger stake</td></tr>
          <tr><td>unclear</td><td>validators cannot place the passage</td><td>challenger stake returned</td></tr>
          <tr><td>fetch_failed</td><td>HTTP error, empty body, unreachable host, file over 400,000 characters</td><td>challenger stake returned</td></tr>
          <tr><td>timed_out</td><td>no resolution within two days; anyone closes it</td><td>challenger stake returned</td></tr>
        </tbody>
      </table>

      <h2 id="architecture">Architecture</h2>
      <p><b>Boundary.</b> Wallet action, then evidence fetch, then a nondeterministic judgment, then the equivalence rule, then a state update, then a withdrawable balance.</p>
      <ul>
        <li><b>Frontend owns:</b> forms, wallet connection, read views, local test-guide runs.</li>
        <li><b>Contract owns:</b> claim and challenge state, identifier validation, the quote check, validator agreement, the settlement table, withdrawals and the stale-challenge exit.</li>
        <li><b>External source owns:</b> the file. It is read from <code>raw.githubusercontent.com/&lt;owner&gt;/&lt;name&gt;/&lt;commit&gt;/&lt;path&gt;</code>. The URL is built from validated parts, and a full commit hash makes the content immutable.</li>
      </ul>
      <table>
        <thead><tr><th>Host</th><th>URL pattern</th><th>Fetch</th><th>Deciding field</th></tr></thead>
        <tbody><tr><td>raw.githubusercontent.com</td><td>/owner/name/&lt;40-hex&gt;/path.sol|.vy</td><td>web.get</td><td>the quoted passage and about 1,500 characters either side</td></tr></tbody>
      </table>
      <h3>Validator agreement</h3>
      <p>
        The outcome kind must match exactly, and so must the judged tier: the tier selects the slash row, so adjacent
        tiers that pay differently never count as agreement. Each validator fetches the file itself and checks that the
        leader&apos;s cited line is a real passage of the window it fetched. A borderline passage can therefore rotate
        leaders or end undetermined. Amounts are never produced by a model.
      </p>

      <h2 id="contract">Smart contract</h2>
      <p>
        Python on GenVM, runner <code>py-genlayer:1jb45…</code>. State: <code>claims</code>, a key index that rejects a
        second active claim for the same repo, commit and path, and per-wallet pending balances.
      </p>
      {CONTRACT_ADDRESS.length === 42 ? (
        <p>Deployed on StudioNet: <a href={explorerAddress(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer" className="mono">{CONTRACT_ADDRESS}</a></p>
      ) : (
        <p>Not deployed in this build yet.</p>
      )}
      <p>Source and tests: <a href={REPO_URL} target="_blank" rel="noreferrer">{REPO_URL}</a></p>

      <h2 id="api">API reference</h2>
      <table>
        <thead><tr><th>Method</th><th>Kind</th><th>Notes</th></tr></thead>
        <tbody>
          <tr><td><code>publish_claim(repo, commit, path, declared_tier)</code></td><td>write, payable</td><td>stake required; tier 0 to 3; lowercases repo and commit</td></tr>
          <tr><td><code>retire_claim(claim_id)</code></td><td>write</td><td>publisher only, while active; stake credited</td></tr>
          <tr><td><code>challenge(claim_id, quote)</code></td><td>write, payable</td><td>not the publisher; 12 to 600 characters; stake at least a tenth</td></tr>
          <tr><td><code>resolve_challenge(claim_id)</code></td><td>write</td><td>validator consensus; anyone can call</td></tr>
          <tr><td><code>void_stale(claim_id)</code></td><td>write</td><td>after 172,800 seconds; returns the counter-stake</td></tr>
          <tr><td><code>withdraw()</code></td><td>write</td><td>zeroes the balance, then transfers</td></tr>
          <tr><td><code>get_claim(id)</code>, <code>get_claim_id(repo, commit, path)</code>, <code>list_claims(start, limit)</code></td><td>view</td><td>JSON strings</td></tr>
          <tr><td><code>get_pending_balance(address)</code>, <code>get_params()</code>, <code>get_next_id()</code></td><td>view</td><td>address lookup is case-insensitive</td></tr>
        </tbody>
      </table>

      <h2 id="faq">FAQ</h2>
      <h3>What do the tests prove?</h3>
      <p>
        The repository tests run the real contract under the GenVM SDK in direct mode with the web and the model mocked.
        They prove the logic, validator agreement rules, settlement amounts and exits. They do not prove how real
        models judge code, real network behavior or real multi-node timing.
      </p>
      <h3>What can the judge not see?</h3>
      <p>
        One file. A privilege granted by a contract the file inherits from, or by a different file, is invisible unless
        the quoted passage shows it. A claim covers one file at one commit.
      </p>
      <h3>Why can a challenger retry after unclear or fetch_failed?</h3>
      <p>Both return the challenger stake, so a vague or failed round costs nothing but time. That is deliberate: neither side should lose money to an undecidable round.</p>
      <h3>Is StudioNet permanent?</h3>
      <p>No. It is a temporary test network. Deployed addresses may not survive resets.</p>
    </div>
  );
}
