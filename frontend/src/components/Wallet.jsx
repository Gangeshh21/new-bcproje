import { useState } from "react";
import { connectWallet, getErrorMessage, switchToGanache } from "../utils/web3";

export default function Wallet({ account, chainId, isOfficial, ready, error, refresh }) {
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState("");
    const onGanache = chainId === "0x539";

    async function connect() {
        setBusy(true);
        setActionError("");
        try {
            await (account ? switchToGanache() : connectWallet());
            await refresh();
        } catch (error) {
            setActionError(getErrorMessage(error));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div>
            {account && (
                <span title={account}>
                    {account.slice(0, 6)}…{account.slice(-4)}
                    {onGanache && !error && (isOfficial ? " · Official" : " · Ganache")}
                </span>
            )}
            {(!account || !onGanache) && (
                <button type="button" disabled={busy} onClick={connect}>
                    {busy ? "Waiting for MetaMask…" : account ? "Switch to Ganache" : "Connect MetaMask"}
                </button>
            )}
            {!ready && (actionError || error) && <div role="alert">{actionError || error}</div>}
        </div>
    );
}
