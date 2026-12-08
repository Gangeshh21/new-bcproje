import { BrowserProvider, Contract, JsonRpcSigner } from "ethers";
import contractData from "../contract/LandRegistry.json";

export const CONTRACT_ADDRESS = contractData.address;
export const CONTRACT_ABI = contractData.abi;

const GANACHE_CHAIN_ID = "0x539";

function getEthereum() {
    if (!window.ethereum) {
        throw new Error("Install MetaMask to use the land registry.");
    }
    return window.ethereum;
}

export async function switchToGanache() {
    const ethereum = getEthereum();
    if (await ethereum.request({ method: "eth_chainId" }) === GANACHE_CHAIN_ID) return;

    const switchNetwork = () => ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: GANACHE_CHAIN_ID }],
    });

    try {
        await switchNetwork();
    } catch (error) {
        if (error.code !== 4902 && error.data?.originalError?.code !== 4902) throw error;

        await ethereum.request({
            method: "wallet_addEthereumChain",
            params: [{
                chainId: GANACHE_CHAIN_ID,
                chainName: "Ganache",
                rpcUrls: ["http://127.0.0.1:7545"],
                nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            }],
        });
        if (await ethereum.request({ method: "eth_chainId" }) !== GANACHE_CHAIN_ID) {
            await switchNetwork();
        }
    }
}

export async function connectWallet() {
    await getEthereum().request({ method: "eth_requestAccounts" });
    await switchToGanache();
}

export async function getReadOnlyContract() {
    const provider = new BrowserProvider(getEthereum());
    const { chainId } = await provider.getNetwork();
    if (chainId !== BigInt(GANACHE_CHAIN_ID)) {
        throw new Error("Select Ganache (chain ID 1337) in MetaMask.");
    }
    if (chainId !== BigInt(contractData.chainId)) {
        throw new Error("The frontend deployment artifact is configured for a different chain.");
    }
    if (await provider.getCode(CONTRACT_ADDRESS) === "0x") {
        throw new Error(`No LandRegistry bytecode at ${CONTRACT_ADDRESS}. Check the Ganache workspace and deployment.`);
    }
    return { provider, contract: new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider) };
}

export async function getWeb3Contract() {
    const ethereum = getEthereum();
    const [address] = await ethereum.request({ method: "eth_accounts" });
    if (!address) throw new Error("Connect your MetaMask wallet first.");

    const { provider, contract } = await getReadOnlyContract();
    const signer = new JsonRpcSigner(provider, address);
    return {
        provider,
        signer,
        address: await signer.getAddress(),
        chainId: Number(BigInt(GANACHE_CHAIN_ID)),
        contract: contract.connect(signer),
    };
}

export function getErrorMessage(error) {
    if (error.code === "ACTION_REJECTED" || error.code === 4001) {
        return "The MetaMask request was declined.";
    }
    return error.reason || error.info?.error?.message || error.shortMessage ||
        error.message || "The request failed.";
}
