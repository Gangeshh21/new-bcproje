import { useEffect, useState } from "react";
import { getErrorMessage, getWeb3Contract } from "../utils/web3";

const statuses = ["Active", "Pending Registration", "Correction Pending"];

export default function MyLands({ revision }) {
    const [lands, setLands] = useState([]);
    const [survey, setSurvey] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let current = true;

        async function loadLands() {
            setLoading(true);
            setError("");
            try {
                const { contract, address } = await getWeb3Contract();
                const [count, threshold] = await Promise.all([
                    contract.landCount(),
                    contract.approvalThreshold(),
                ]);
                const records = [];
                for (let id = 1n; id <= count; id++) {
                    const land = await contract.getLand(id);
                    if (land.owner.toLowerCase() === address.toLowerCase()) {
                        records.push({
                            land,
                            approvals: await contract.getRegistrationApprovalCount(id),
                            threshold,
                        });
                    }
                }
                if (current) setLands(records);
            } catch (error) {
                if (current) setError(getErrorMessage(error));
            } finally {
                if (current) setLoading(false);
            }
        }

        loadLands();
        return () => { current = false; };
    }, [revision]);

    const visibleLands = lands.filter(({ land }) =>
        land.surveyNumber.toLowerCase().includes(survey.trim().toLowerCase())
    );

    return (
        <div style={{ margin: "40px" }}>
            <h2>My Land Records</h2>
            <label>
                Survey number{" "}
                <input value={survey} onChange={event => setSurvey(event.target.value)} />
            </label>
            {error && <p role="alert">{error}</p>}
            {loading && <p role="status">Loading land records…</p>}
            {!loading && !error && visibleLands.length === 0 && <p>No records found.</p>}
            {visibleLands.map(({ land, approvals, threshold }) => (
                <div key={String(land.id)} style={{
                    border: "1px solid gray", padding: "15px", marginBottom: "15px", borderRadius: "10px",
                    overflowWrap: "anywhere",
                }}>
                    <p><b>ID:</b> {String(land.id)}</p>
                    <p><b>Owner:</b> {land.owner}</p>
                    <p><b>Survey Number:</b> {land.surveyNumber}</p>
                    <p><b>Area:</b> {land.area}</p>
                    <p><b>Coordinates:</b> {Number(land.latitude) / 1e6}, {Number(land.longitude) / 1e6}</p>
                    <p><b>Document Hash:</b> {land.documentHash}</p>
                    <p><b>Chameleon Hash:</b> {land.chameleonHash}</p>
                    <p><b>Check Value:</b> {land.checkValue}</p>
                    <p><b>Registration Approvals:</b> {String(approvals)}/{String(threshold)}</p>
                    <p><b>Status:</b> {land.rejected ? "Rejected" : statuses[Number(land.status)]}</p>
                </div>
            ))}
        </div>
    );
}
