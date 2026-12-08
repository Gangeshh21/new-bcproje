import { useEffect, useState } from "react";
import { getContract } from "../contract/contract";

export default function Dashboard({ revision }) {

    const [landCount, setLandCount] = useState(0);
    const [correctionCount, setCorrectionCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    async function load() {

        try {

            setLoading(true);
            setError("");

            const { contract } = await getContract();

            // Read directly from deployed LandRegistry contract
            const lands = await contract.landCount();
            const corrections = await contract.correctionCount();

            console.log("Dashboard contract:", await contract.getAddress());
            console.log("Blockchain Land Count:", lands.toString());
            console.log(
                "Blockchain Correction Count:",
                corrections.toString()
            );

            setLandCount(Number(lands));
            setCorrectionCount(Number(corrections));

        } catch (err) {

            console.error(
                "Dashboard loading failed:",
                err
            );

            setError(
                err.shortMessage ||
                err.reason ||
                err.message ||
                "Unable to load blockchain statistics"
            );

            setLandCount(0);
            setCorrectionCount(0);

        } finally {

            setLoading(false);

        }

    }

    useEffect(() => {
        const task = window.setTimeout(load, 0);
        return () => window.clearTimeout(task);
    }, [revision]);

    return (

        <div>

            <div
                style={{
                    display: "flex",
                    justifyContent: "center",
                    gap: "20px",
                    marginTop: "30px",
                    marginBottom: "30px",
                    flexWrap: "wrap"
                }}
            >

                {/* TOTAL LAND */}

                <div
                    style={{
                        background: "#2563eb",
                        color: "white",
                        padding: "20px",
                        borderRadius: "12px",
                        width: "220px",
                        textAlign: "center"
                    }}
                >

                    <h2>
                        {loading ? "..." : landCount}
                    </h2>

                    <p>
                        Total Lands
                    </p>

                </div>


                {/* TOTAL CORRECTIONS */}

                <div
                    style={{
                        background: "#ca8a04",
                        color: "white",
                        padding: "20px",
                        borderRadius: "12px",
                        width: "220px",
                        textAlign: "center"
                    }}
                >

                    <h2>
                        {loading ? "..." : correctionCount}
                    </h2>

                    <p>
                        Total Corrections
                    </p>

                </div>

            </div>


            {/* ERROR */}

            {error && (

                <div
                    style={{
                        width: "90%",
                        maxWidth: "600px",
                        margin: "10px auto",
                        padding: "12px",
                        background: "#fee2e2",
                        color: "#991b1b",
                        borderRadius: "8px",
                        textAlign: "center"
                    }}
                >

                    <b>
                        Blockchain data loading failed
                    </b>

                    <p>
                        {error}
                    </p>

                    <button
                        onClick={load}
                    >
                        Retry
                    </button>

                </div>

            )}

        </div>

    );

}