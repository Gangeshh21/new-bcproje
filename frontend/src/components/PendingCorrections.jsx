import { useEffect, useState } from "react";
import { getErrorMessage, getWeb3Contract } from "../utils/web3";

export default function PendingCorrections({ revision, onConfirmed, isOfficial }) {
    const [corrections, setCorrections] = useState([]);
    const [threshold, setThreshold] = useState("");
    const [loading, setLoading] = useState(true);
    const [pendingId, setPendingId] = useState(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loadError, setLoadError] = useState("");

    useEffect(() => {
        let current = true;

        async function loadCorrections() {
            setLoading(true);
            setLoadError("");
            try {
                const { contract, address } = await getWeb3Contract();
                const [count, required] = await Promise.all([
                    contract.correctionCount(), contract.approvalThreshold(),
                ]);
                const records = [];
                for (let id = 1n; id <= count; id++) {
                    const audit = await contract.getCorrectionAudit(id);
                    const [correctionId, landId, owner, oldArea, oldLatitude, oldLongitude,
                        oldDocument, chameleonHash, oldCheck, area, latitude, longitude,
                        document, checkValue, reason, approvals, executed, rejected, executedAt] = audit;
                    const voted = isOfficial && !executed && !rejected &&
                        await contract.hasApprovedCorrection(id, address);
                    records.push({
                        id: String(correctionId), landId: String(landId), owner, oldArea,
                        oldLatitude, oldLongitude, oldDocument, chameleonHash, oldCheck, area,
                        latitude, longitude, document, checkValue, reason, approvals: String(approvals),
                        executed, rejected, executedAt, voted,
                    });
                }
                if (current) {
                    setCorrections(records.reverse());
                    setThreshold(String(required));
                }
            } catch (error) {
                if (current) setLoadError(getErrorMessage(error));
            } finally {
                if (current) setLoading(false);
            }
        }

        loadCorrections();
        return () => { current = false; };
    }, [revision, isOfficial]);

    async function approve(id) {
        setPendingId(id);
        setError("");
        setMessage("Confirm the correction approval in MetaMask…");
        try {
            const { contract } = await getWeb3Contract();
            const tx = await contract.approveCorrection(id);
            setMessage(`Correction approval pending · ${tx.hash}`);
            await tx.wait();
            setMessage(`Approval confirmed for correction #${id}.`);
            onConfirmed();
        } catch (error) {
            setMessage("");
            setError(getErrorMessage(error));
        } finally {
            setPendingId(null);
        }
    }

    function coordinates(latitude, longitude) {
        return `${Number(latitude) / 1e6}, ${Number(longitude) / 1e6}`;
    }

    return (
        <div style={{ maxWidth: "900px", margin: "40px auto", padding: "30px" }}>
            <h2>Correction Approvals and Audit</h2>
            {message && <p role="status" style={{ overflowWrap: "anywhere" }}>{message}</p>}
            {error && <p role="alert">{error}</p>}
            {loadError && <p role="alert">{loadError}</p>}
            {loading && <p role="status">Loading corrections…</p>}
            {!loading && !loadError && corrections.length === 0 && <p>No correction requests.</p>}
            {corrections.map(c => (
                <div key={c.id} style={{
                    border: "1px solid gray", padding: "20px", margin: "15px 0", borderRadius: "10px",
                    overflowWrap: "anywhere",
                }}>
                    <h3>Correction #{c.id} · Land #{c.landId}</h3>
                    <p><b>Owner:</b> {c.owner}</p>
                    <p><b>Area:</b> {c.oldArea} → {c.area}</p>
                    <p><b>Reason:</b> {c.reason}</p>
                    <p><b>Approvals:</b> {c.approvals}/{threshold}</p>
                    <p><b>Status:</b> {c.executed ? "Executed" : c.rejected ? "Rejected" : "Pending Approval"}</p>
                    {c.executed && <p><b>Executed:</b> {new Date(Number(c.executedAt) * 1000).toLocaleString()}</p>}
                    <details>
                        <summary>Audit details</summary>
                        <p><b>Coordinates:</b> {coordinates(c.oldLatitude, c.oldLongitude)} → {coordinates(c.latitude, c.longitude)}</p>
                        <p><b>Previous Document SHA-256:</b> {c.oldDocument}</p>
                        <p><b>New Document SHA-256:</b> {c.document}</p>
                        <p><b>Chameleon Hash:</b> {c.chameleonHash}</p>
                        <p><b>Check Value:</b> {c.oldCheck} → {c.checkValue}</p>
                    </details>
                    {isOfficial && !c.executed && !c.rejected && (
                        <button type="button" onClick={() => approve(c.id)}
                            disabled={c.voted || pendingId !== null || loading}>
                            {c.voted ? "Already Approved" : pendingId === c.id ? "Approval Pending…" : "Approve Correction"}
                        </button>
                    )}
                </div>
            ))}
        </div>
    );
}
