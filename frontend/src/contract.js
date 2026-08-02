import { BrowserProvider, Contract } from "ethers";
import contractData from "./LandRegistry.json";

export const CONTRACT_ADDRESS = contractData.address;
export const CONTRACT_ABI = contractData.abi;

export async function getContract() {
    if (!window.ethereum) {
        throw new Error("MetaMask is not installed");
    }

    await window.ethereum.request({
        method: "eth_requestAccounts",
    });

    const provider = new BrowserProvider(window.ethereum);

    const signer = await provider.getSigner();

    const contract = new Contract(
        CONTRACT_ADDRESS,
        CONTRACT_ABI,
        signer
    );

    return {
        provider,
        signer,
        contract,
    };
}