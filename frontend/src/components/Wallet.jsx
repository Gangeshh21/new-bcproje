import { useState } from "react";

export default function Wallet() {

    const [account, setAccount] = useState("");

    async function connectWallet() {

        if (!window.ethereum) {
            alert("Install MetaMask");
            return;
        }

        const accounts = await window.ethereum.request({
            method: "eth_requestAccounts",
        });

        setAccount(accounts[0]);
    }

    return (
        <div>

            {account ? (

                <span>

                    {account.substring(0, 6)}
                    ...
                    {account.substring(account.length - 4)}

                </span>

            ) : (

                <button onClick={connectWallet}>
                    Connect Wallet
                </button>

            )}

        </div>
    );
}