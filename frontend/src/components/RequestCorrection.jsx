import { useState } from "react";
import {
    getWeb3Contract,
    getErrorMessage
} from "../utils/web3";

const BACKEND_URL = "http://localhost:5001";

export default function RequestCorrection({ onConfirmed }) {

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [fileInputKey, setFileInputKey] = useState(0);
    const [data, setData] = useState({
        landId: "",
        area: "",
        latitude: "",
        longitude: "",
        document: "",
        reason: ""
    });

    const [file, setFile] = useState(null);

    const [uploading, setUploading] =
        useState(false);

    const [generatingHash, setGeneratingHash] =
        useState(false);

    const [loading, setLoading] =
        useState(false);


    // =====================================================
    // HANDLE INPUT
    // =====================================================

    function handle(event) {

        const {
            name,
            value
        } = event.target;

        setData(previous => ({
            ...previous,
            [name]: value
        }));

    }


    // =====================================================
    // FILE SELECT
    // =====================================================

    function handleFile(event) {

        const selectedFile =
            event.target.files?.[0];

        setFile(selectedFile || null);

        setData(previous => ({
            ...previous,
            document: ""
        }));

    }


    // =====================================================
    // SCALE COORDINATE
    // =====================================================

    function scaleCoordinate(value, type) {

        const number = Number(value);

        if (!Number.isFinite(number)) {

            throw new Error(
                `Invalid ${type}`
            );

        }

        if (
            type === "latitude" &&
            (number < -90 || number > 90)
        ) {

            throw new Error(
                "Latitude must be between -90 and 90"
            );

        }

        if (
            type === "longitude" &&
            (number < -180 || number > 180)
        ) {

            throw new Error(
                "Longitude must be between -180 and 180"
            );

        }

        return Math.round(
            number * 1000000
        );

    }


    // =====================================================
    // UPLOAD DOCUMENT + SHA-256
    // =====================================================

    async function uploadDocument() {

        if (!file) {

            setError("Select a document first.");

            return;

        }

        try {

            setError("");
            setMessage("");
            setUploading(true);

            const formData =
                new FormData();

            formData.append(
                "document",
                file
            );

            const response =
                await fetch(
                    `${BACKEND_URL}/api/documents/upload`,
                    {
                        method: "POST",
                        body: formData
                    }
                );

            const result =
                await response.json();

            console.log(
                "Document upload response:",
                result
            );

            if (!response.ok) {

                throw new Error(
                    result.error ||
                    "Document upload failed"
                );

            }


            // IMPORTANT:
            // Backend returns "documentHash"

            const hash =
                result.documentHash ||
                result.sha256 ||
                result.hash;


            if (!hash) {

                throw new Error(
                    "Backend did not return document SHA-256 hash"
                );

            }


            setData(previous => ({
                ...previous,
                document: hash
            }));


            console.log(
                "Document SHA-256:",
                hash
            );


            setMessage("Document uploaded and SHA-256 verified by the server.");

        }
        catch (error) {

            console.error(
                "Document upload error:",
                error
            );

            setError(getErrorMessage(error));

        }
        finally {

            setUploading(false);

        }

    }


    // =====================================================
    // GENERATE CHAMELEON CORRECTION HASH
    // =====================================================

    async function generateCorrectionHash(
        latitude,
        longitude,
        survey
    ) {

        const response =
            await fetch(
                `${BACKEND_URL}/generateCorrectionHash`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({

                        landId:
                            Number(
                                data.landId
                            ),

                        survey:
                            survey,

                        area:
                            data.area,

                        latitude:
                            latitude,

                        longitude:
                            longitude,

                        document:
                            data.document

                    })
                }
            );


        const result =
            await response.json();


        console.log(
            "Correction hash response:",
            result
        );


        if (!response.ok) {

            throw new Error(
                result.error ||
                "Failed to generate correction hash"
            );

        }


        if (!result.hash) {

            throw new Error(
                "Backend did not return Chameleon Hash"
            );

        }


        if (
            result.sameHash !== true
        ) {

            throw new Error(
                "Chameleon collision failed. Old and new hashes are different."
            );

        }


        return result;

    }


    // =====================================================
    // SUBMIT CORRECTION
    // =====================================================

    async function submit() {

        setLoading(true);
        setError("");
        setMessage("");
        try {

            // =================================================
            // VALIDATION
            // =================================================

            if (
                !data.landId ||
                !data.area ||
                !data.latitude ||
                !data.longitude ||
                !data.document ||
                !data.reason
            ) {

                throw new Error("Fill all fields and upload the new document.");

            }


            // =================================================
            // LAND ID
            // =================================================

            const landId =
                Number(
                    data.landId
                );


            if (
                !Number.isSafeInteger(landId) ||
                landId <= 0
            ) {

                throw new Error(
                    "Land ID must be a valid positive number."
                );

            }


            // =================================================
            // SCALE LATITUDE
            // =================================================

            const newLatitude =
                scaleCoordinate(
                    data.latitude,
                    "latitude"
                );


            // =================================================
            // SCALE LONGITUDE
            // =================================================

            const newLongitude =
                scaleCoordinate(
                    data.longitude,
                    "longitude"
                );


            // FETCH ORIGINAL SURVEY NUMBER FROM BLOCKCHAIN

            const { contract, address } = await getWeb3Contract();
            const landRecord = await contract.getLand(landId);
            if (landRecord.owner.toLowerCase() !== address.toLowerCase()) {
                throw new Error("Switch to the parcel owner’s MetaMask account.");
            }
            if (landRecord.rejected || landRecord.status !== 0n) {
                throw new Error("Only active land records can be corrected.");
            }

            const surveyNumber =
                landRecord.surveyNumber;

            if (
                !surveyNumber ||
                !String(surveyNumber).trim()
            ) {
                throw new Error(
                    "Could not fetch original survey number from blockchain."
                );
            }

            console.log(
                "Original Survey Number:",
                surveyNumber
            );


            console.log(
                "========================================"
            );

            console.log(
                "CORRECTION REQUEST"
            );

            console.log(
                "Land ID:",
                landId
            );

            console.log(
                "New Area:",
                data.area
            );

            console.log(
                "New Latitude:",
                newLatitude
            );

            console.log(
                "New Longitude:",
                newLongitude
            );

            console.log(
                "Document Hash:",
                data.document
            );

            console.log(
                "Reason:",
                data.reason
            );


            // =================================================
            // GENERATE CHAMELEON COLLISION
            // =================================================

            setGeneratingHash(true);


            console.log(
                "Generating Chameleon collision..."
            );


            const result =
                await generateCorrectionHash(
                    newLatitude,
                    newLongitude,
                    surveyNumber
                );


            console.log(
                "========================================"
            );

            console.log(
                "OLD HASH == NEW HASH:",
                result.sameHash
            );

            console.log(
                "New Chameleon Hash:",
                result.hash
            );

            console.log(
                "New Check Value:",
                result.checkValue
            );

            console.log(
                "========================================"
            );


            if (result.sameHash !== true || result.hash !== landRecord.chameleonHash) {
                throw new Error("The backend correction hash does not match this parcel’s on-chain hash. Check the backend data for this Ganache deployment.");
            }


            // =================================================
            // EXACT SOLIDITY ARGUMENT ORDER
            // =================================================

            /*
             *
             * Solidity:
             *
             * requestCorrection(
             *     uint256 landId,
             *     string newArea,
             *     int256 newLatitude,
             *     int256 newLongitude,
             *     string newDocumentHash,
             *     string reason,
             *     string newCheckValue
             * )
             *
             */


            const newArea =
                data.area;

            const newDocumentHash =
                data.document;

            const reason =
                data.reason;

            const newCheckValue =
                result.checkValue;


            console.log(
                "Blockchain arguments:",
                {
                    landId,
                    newArea,
                    newLatitude,
                    newLongitude,
                    newDocumentHash,
                    reason,
                    newCheckValue
                }
            );


            // =================================================
            // SEND TRANSACTION
            // =================================================

            setMessage("Confirm the correction request in MetaMask…");

            const tx =
                await contract.requestCorrection(

                    landId,

                    newArea,

                    newLatitude,

                    newLongitude,

                    newDocumentHash,

                    reason,

                    newCheckValue

                );


            console.log(
                "Correction TX:",
                tx.hash
            );


            // =================================================
            // WAIT FOR CONFIRMATION
            // =================================================

            setMessage(`Correction request pending · ${tx.hash}`);
            await tx.wait();
            onConfirmed();


            console.log(
                "Correction transaction confirmed."
            );


            setMessage("Correction request confirmed. Waiting for government approval.");


            // =================================================
            // RESET FORM
            // =================================================

            setData({
                landId: "",
                area: "",
                latitude: "",
                longitude: "",
                document: "",
                reason: ""
            });


            setFile(null);
            setFileInputKey(key => key + 1);


        }
        catch (error) {

            console.error(
                "Correction Error:",
                error
            );


            setMessage("");
            setError(getErrorMessage(error));

        }
        finally {

            setLoading(false);

            setGeneratingHash(false);

        }

    }


    // =====================================================
    // UI
    // =====================================================

    return (

        <div
            style={{
                maxWidth: "900px",
                margin: "40px auto",
                padding: "30px",
                border: "1px solid #ddd",
                borderRadius: "12px",
                background: "#fff"
            }}
        >

            <h2>
                Request Correction
            </h2>


            <p>
                Request a correction for an
                active land record for government approval.
            </p>


            {/* =========================================
                LAND ID
            ========================================= */}

            <label>
                <b>Land ID</b>
            </label>

            <input
                type="number"
                placeholder="e.g. 3"
                name="landId"
                value={data.landId}
                onChange={handle}
                style={{
                    width: "100%",
                    padding: "10px",
                    marginTop: "5px",
                    marginBottom: "15px",
                    boxSizing: "border-box"
                }}
            />


            {/* =========================================
                NEW AREA
            ========================================= */}

            <label>
                <b>New Area</b>
            </label>

            <input
                type="text"
                placeholder="e.g. 125"
                name="area"
                value={data.area}
                onChange={handle}
                style={{
                    width: "100%",
                    padding: "10px",
                    marginTop: "5px",
                    marginBottom: "15px",
                    boxSizing: "border-box"
                }}
            />


            {/* =========================================
                NEW LATITUDE
            ========================================= */}

            <label>
                <b>New Latitude</b>
            </label>

            <input
                type="number"
                step="0.000001"
                placeholder="e.g. 28.000000"
                name="latitude"
                value={data.latitude}
                onChange={handle}
                style={{
                    width: "100%",
                    padding: "10px",
                    marginTop: "5px",
                    marginBottom: "15px",
                    boxSizing: "border-box"
                }}
            />


            {/* =========================================
                NEW LONGITUDE
            ========================================= */}

            <label>
                <b>New Longitude</b>
            </label>

            <input
                type="number"
                step="0.000001"
                placeholder="e.g. 77.000000"
                name="longitude"
                value={data.longitude}
                onChange={handle}
                style={{
                    width: "100%",
                    padding: "10px",
                    marginTop: "5px",
                    marginBottom: "15px",
                    boxSizing: "border-box"
                }}
            />


            {/* =========================================
                DOCUMENT
            ========================================= */}

            <label>
                <b>New Supporting Document</b>
            </label>

            <br />
            <br />

            <input
                key={fileInputKey}
                disabled={uploading || loading}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={handleFile}
            />


            <br />
            <br />


            <button
                onClick={uploadDocument}
                disabled={
                    !file || loading ||
                    uploading
                }
            >

                {uploading
                    ? "Uploading..."
                    : "Upload & Generate SHA-256"
                }

            </button>


            <br />
            <br />


            {/* =========================================
                DOCUMENT HASH
            ========================================= */}

            <label>
                <b>
                    New Document SHA-256
                </b>
            </label>

            <textarea
                readOnly
                value={data.document}
                rows={3}
                placeholder="SHA-256 hash will appear here"
                style={{
                    width: "100%",
                    marginTop: "5px",
                    boxSizing: "border-box"
                }}
            />


            <br />
            <br />


            {/* =========================================
                REASON
            ========================================= */}

            <label>
                <b>
                    Reason for Change
                </b>
            </label>

            <textarea
                placeholder="e.g. Correction after resurvey"
                name="reason"
                value={data.reason}
                onChange={handle}
                rows={4}
                style={{
                    width: "100%",
                    marginTop: "5px",
                    boxSizing: "border-box"
                }}
            />


            <br />
            <br />


            {/* =========================================
                SUBMIT
            ========================================= */}

            {message && <p role="status" style={{ overflowWrap: "anywhere" }}>{message}</p>}
            {error && <p role="alert">{error}</p>}
            <button
                onClick={submit}
                disabled={
                    loading ||
                    uploading ||
                    generatingHash
                }
                style={{
                    padding: "12px 20px",
                    cursor:
                        loading ||
                        uploading ||
                        generatingHash
                            ? "not-allowed"
                            : "pointer"
                }}
            >

                {generatingHash

                    ? "Generating Chameleon Collision..."

                    : loading

                    ? "Submitting Correction..."

                    : "Submit Correction"

                }

            </button>


        </div>

    );

}