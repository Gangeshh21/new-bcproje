import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage, getWeb3Contract } from "./utils/web3";
import Navbar from "./components/Navbar";
import Dashboard from "./components/Dashboard";
import RegisterLand from "./components/RegisterLand";
import MyLands from "./components/MyLands";
import RequestCorrection from "./components/RequestCorrection";
import PendingCorrections from "./components/PendingCorrections";
import GovernmentVerification from "./components/GovernmentVerification";

export default function App() {
    const [wallet, setWallet] = useState({});
    const [revision, setRevision] = useState(0);
    const walletRequest = useRef({ version: 0 });
    const onConfirmed = () => setRevision(value => value + 1);

    const refresh = useCallback(async () => {
        const ethereum = window.ethereum;
        if (!ethereum) return;

        const request = ++walletRequest.current.version;
        let next = {};
        try {
            const [[account], chainId] = await Promise.all([
                ethereum.request({ method: "eth_accounts" }),
                ethereum.request({ method: "eth_chainId" }),
            ]);
            next = { account, chainId };
            if (account && chainId === "0x539") {
                const { contract, address } = await getWeb3Contract();
                next.isOfficial = await contract.officials(address);
                next.ready = true;
            }
        } catch (error) {
            next.error = getErrorMessage(error);
        }
        if (request === walletRequest.current.version) setWallet(next);
    }, []);

    useEffect(() => {
        const ethereum = window.ethereum;
        if (!ethereum) return;

        function walletChanged() {
            setWallet({});
            refresh();
        }

        const requests = walletRequest.current;
        refresh();
        ethereum.on("accountsChanged", walletChanged);
        ethereum.on("chainChanged", walletChanged);
        ethereum.on("disconnect", walletChanged);
        return () => {
            requests.version++;
            ethereum.removeListener("accountsChanged", walletChanged);
            ethereum.removeListener("chainChanged", walletChanged);
            ethereum.removeListener("disconnect", walletChanged);
        };
    }, [refresh]);

    return (
        <div>
            <Navbar wallet={{ ...wallet, refresh }} />
            <h1 style={{ textAlign: "center", marginTop: "50px" }}>
                Redactable Blockchain-Based Land Registry
            </h1>
            {wallet.ready ? (
                <main key={`${wallet.chainId}:${wallet.account}`}>
                    <Dashboard revision={revision} />
                    <RegisterLand onConfirmed={onConfirmed} />
                    <MyLands revision={revision} />
                    <RequestCorrection onConfirmed={onConfirmed} />
                    <PendingCorrections revision={revision} onConfirmed={onConfirmed} isOfficial={wallet.isOfficial} />
                    <GovernmentVerification revision={revision} onConfirmed={onConfirmed} />
                </main>
            ) : (
                <p style={{ textAlign: "center" }}>
                    Connect MetaMask and select Ganache to open the registry.
                </p>
            )}
        </div>
    );
}
