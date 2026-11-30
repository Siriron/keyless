import json
import sys
import pytest

CONTRACT = "contracts/keyless.py"
SDK_VERSION = "v0.2.16"
REPO = "acme/vault"
COMMIT = "a" * 40
PATH = "src/Vault.sol"
URL = r"raw\.githubusercontent\.com/acme/vault/" + COMMIT + "/src/Vault.sol"
SOURCE = (
    "pragma solidity ^0.8.20;\n"
    "contract Vault {\n"
    "    address public owner;\n"
    "    function sweep(address to) external onlyOwner {\n"
    "        payable(to).transfer(address(this).balance);\n"
    "    }\n"
    "    function pause() external onlyOwner { paused = true; }\n"
    "    function setFee(uint256 f) external onlyOwner { require(f <= 100); fee = f; }\n"
    "}\n"
)
QUOTE_SWEEP = "function sweep(address to) external onlyOwner { payable(to).transfer(address(this).balance); }"
QUOTE_PAUSE = "function pause() external onlyOwner { paused = true; }"
QUOTE_FEE = "function setFee(uint256 f) external onlyOwner { require(f <= 100); fee = f; }"
GOOD = "The quoted function lets the owner act on the contract as described."
STAKE = 1000


def llm(tier, cited="", reason=GOOD):
    return json.dumps({"tier": str(tier), "cited_line": cited, "reasoning_summary": reason})


def judge_json(tier, cited):
    return llm(tier, cited)


@pytest.fixture(autouse=True)
def _strict(direct_vm):
    direct_vm.strict_mocks = True
    yield


@pytest.fixture
def transfers():
    rec = []
    gl = sys.modules["genlayer.gl"]
    saved = gl.get_contract_at

    class _F:
        def __init__(self, a):
            self.a = a

        def emit_transfer(self, value):
            rec.append((str(self.a).lower(), int(value)))

    gl.get_contract_at = lambda a: _F(a)
    yield rec
    gl.get_contract_at = saved


@pytest.fixture
def c(direct_vm, direct_deploy):
    return direct_deploy(CONTRACT, sdk_version=SDK_VERSION)


def addr(a):
    """lowercase hex form the contract uses as a key, via its own str(Address) rule"""
    from genlayer import Address
    return str(a if isinstance(a, Address) else Address(a)).lower()


def publish(c, vm, who, tier=1, stake=STAKE, repo=REPO, commit=COMMIT, path=PATH):
    vm.sender = who
    vm.value = stake
    out = json.loads(c.publish_claim(repo, commit, path, tier))
    vm.value = 0
    return out["claim_id"]


def challenge(c, vm, who, cid, quote=QUOTE_SWEEP, stake=100):
    vm.sender = who
    vm.value = stake
    out = c.challenge(cid, quote)
    vm.value = 0
    return out


def mock_file(vm, body=SOURCE, status=200):
    vm.mock_web(URL, {"status": status, "body": body})


def resolve(c, vm, cid, tier=4, cited="payable(to).transfer(address(this).balance);", body=SOURCE):
    mock_file(vm, body)
    vm.mock_llm(r".*", llm(tier, cited))
    return json.loads(c.resolve_challenge(cid))


def claim(c, cid):
    return json.loads(c.get_claim(cid))


def pending(c, who):
    return json.loads(c.get_pending_balance(addr(who)))["pending_balance"]
