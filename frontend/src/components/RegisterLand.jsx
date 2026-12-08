import { useState } from "react";
import { sha256 } from "js-sha256";

import LandMap from "./LandMap";
import { getErrorMessage, getWeb3Contract } from "../utils/web3";


// =====================================================
// BACKEND
// =====================================================

const BACKEND_URL =
    "http://localhost:5001";


// =====================================================
// SCALE LAT/LNG FOR SOLIDITY
// 28.123456 -> 28123456
// =====================================================

function scaleCoordinate(value) {

    return Math.round(
        Number(value) * 1000000
    );

}


// =====================================================
// REGISTER LAND
// =====================================================

export default function RegisterLand({ onConfirmed }) {

    const [confirmedRegistration, setConfirmedRegistration] = useState(null);
    const [fileInputKey, setFileInputKey] = useState(0);
    const [form, setForm] = useState({

        survey: "",
        area: "",
        latitude: "",
        longitude: "",
        documentHash: "",
        documentPath: ""

    });


    const [
        selectedLocation,
        setSelectedLocation
    ] = useState(null);


    const [
        uploading,
        setUploading
    ] = useState(false);


    const [
        submitting,
        setSubmitting
    ] = useState(false);


    const [
        message,
        setMessage
    ] = useState("");


    const [
        error,
        setError
    ] = useState("");


    // =====================================================
    // INPUT HANDLER
    // =====================================================

    function handleChange(e) {

        const {
            name,
            value
        } = e.target;


        setForm(prev => ({

            ...prev,

            [name]: value

        }));

    }


    // =====================================================
    // MAP LOCATION
    // =====================================================

    function handleLocationSelect(
        location
    ) {

        setSelectedLocation(
            location
        );


        setForm(prev => ({

            ...prev,

            latitude:
                Number(
                    location.latitude
                ).toFixed(6),

            longitude:
                Number(
                    location.longitude
                ).toFixed(6)

        }));


        setError("");

        setMessage(
            "Parcel location selected."
        );

    }


    // =====================================================
    // DOCUMENT UPLOAD
    // =====================================================

    async function handleFile(e) {

        const file =
            e.target.files?.[0];


        setForm(previous => ({ ...previous, documentHash: "", documentPath: "" }));

        if (!file) {

            return;

        }


        try {

            setUploading(true);

            setError("");

            setMessage(
                "Calculating document SHA-256..."
            );


            // ------------------------------------------------
            // 1. CLIENT SHA-256
            // ------------------------------------------------

            const buffer =
                await file.arrayBuffer();


            const clientHash =
                sha256(buffer);


            console.log(
                "Client SHA-256:",
                clientHash
            );


            // ------------------------------------------------
            // 2. SEND FILE TO BACKEND
            // ------------------------------------------------

            setMessage(
                "Uploading document..."
            );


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

                        body:
                            formData

                    }
                );


            let result;


            try {

                result =
                    await response.json();

            }
            catch {

                throw new Error(
                    "Backend returned an invalid response."
                );

            }


            if (!response.ok) {

                throw new Error(
                    result.error ||
                    "Document upload failed."
                );

            }


            // ------------------------------------------------
            // 3. VERIFY CLIENT/SERVER HASH
            // ------------------------------------------------

            const serverHash =
                result.documentHash;


            if (!serverHash) {

                throw new Error(
                    "Backend did not return document SHA-256."
                );

            }


            if (
                clientHash.toLowerCase() !==
                serverHash.toLowerCase()
            ) {

                throw new Error(
                    "SHA-256 verification failed. Client and server hashes are different."
                );

            }


            console.log(
                "Server SHA-256:",
                serverHash
            );


            // ------------------------------------------------
            // 4. SAVE HASH + FILE PATH
            // ------------------------------------------------

            setForm(prev => ({

                ...prev,

                documentHash:
                    serverHash,

                documentPath:
                    result.file?.path ||
                    result.file?.filename ||
                    ""

            }));


            setMessage(
                "Document uploaded successfully. SHA-256 verified."
            );

        }
        catch (err) {

            console.error(
                "Document upload error:",
                err
            );


            setError(
                err.message ||
                "Document upload failed."
            );

        }
        finally {

            setUploading(false);

        }

    }


    // =====================================================
    // GET LAND ID FROM TRANSACTION
    // =====================================================

    function getSubmittedLandId(receipt, contract) {
        for (const log of receipt.logs) {
            if (log.address.toLowerCase() !== contract.target.toLowerCase()) continue;
            const parsed = contract.interface.parseLog(log);
            if (parsed?.name === "LandRegistrationRequested") return String(parsed.args.landId);
        }
        throw new Error("Registration confirmed, but its receipt is missing the land ID.");
    }

    async function saveOriginalChameleonData(
        landId,
        hashResult
    ) {

        if (
            landId === null ||
            landId === undefined
        ) {

            throw new Error(
                "Land ID could not be determined, so Chameleon data cannot be saved."
            );

        }


        if (
            hashResult.m ===
                undefined ||
            hashResult.r ===
                undefined
        ) {

            throw new Error(
                "Chameleon m/r values were not returned by the backend."
            );

        }


        const response =
            await fetch(
                `${BACKEND_URL}/saveLandHash`,
                {

                    method: "POST",

                    headers: {

                        "Content-Type":
                            "application/json"

                    },

                    body:
                        JSON.stringify({

                            landId:
                                landId,

                            m:
                                hashResult.m,

                            r:
                                hashResult.r,

                            hash:
                                hashResult.hash

                        })

                }
            );


        let result;


        try {

            result =
                await response.json();

        }
        catch {

            throw new Error(
                "Backend returned an invalid response while saving Chameleon data."
            );

        }


        if (!response.ok) {

            throw new Error(
                result.error ||
                "Failed to save original Chameleon data."
            );

        }


        return result;

    }


    // =====================================================
    // SUBMIT LAND
    // =====================================================

    async function finishRegistration(landId, hashResult) {
        setMessage(`Land #${landId} confirmed. Saving correction data…`);
        try {
            await saveOriginalChameleonData(landId, hashResult);
        } catch (error) {
            throw new Error(`Land #${landId} is on-chain. Retry saving correction data. ${getErrorMessage(error)}`, { cause: error });
        }
        setConfirmedRegistration(null);
        setMessage(`Land #${landId} submitted successfully. Waiting for government approval.`);
        setForm({ survey: "", area: "", latitude: "", longitude: "", documentHash: "", documentPath: "" });
        setSelectedLocation(null);
        setFileInputKey(key => key + 1);
    }

    async function submitLand() {

        try {

            setError("");
            setMessage("");
            if (confirmedRegistration) {
                setSubmitting(true);
                await finishRegistration(confirmedRegistration.landId, confirmedRegistration.hashResult);
                return;
            }


            // =================================================
            // VALIDATION
            // =================================================

            if (
                !form.survey.trim()
            ) {

                throw new Error(
                    "Survey number is required."
                );

            }


            if (
                !form.area.trim()
            ) {

                throw new Error(
                    "Area is required."
                );

            }


            if (
                !selectedLocation
            ) {

                throw new Error(
                    "Please select the parcel location on the map."
                );

            }


            if (
                !form.documentHash
            ) {

                throw new Error(
                    "Please upload the supporting document."
                );

            }


            const latitude =
                Number(
                    form.latitude
                );


            const longitude =
                Number(
                    form.longitude
                );


            if (
                !Number.isFinite(
                    latitude
                ) ||
                !Number.isFinite(
                    longitude
                )
            ) {

                throw new Error(
                    "Invalid latitude or longitude."
                );

            }


            if (
                latitude < -90 ||
                latitude > 90
            ) {

                throw new Error(
                    "Latitude must be between -90 and 90."
                );

            }


            if (
                longitude < -180 ||
                longitude > 180
            ) {

                throw new Error(
                    "Longitude must be between -180 and 180."
                );

            }


            const latitudeScaled = scaleCoordinate(latitude);
            const longitudeScaled = scaleCoordinate(longitude);

            setSubmitting(true);


            // =================================================
            // CONNECT META MASK
            // =================================================

            setMessage(
                "Connecting to MetaMask..."
            );


            const {
                contract,
                address,
                chainId
            } =
                await getWeb3Contract();


            console.log(
                "Connected owner:",
                address
            );


            console.log(
                "Chain ID:",
                chainId
            );


            console.log(
                "Contract:",
                contract.target
            );


            // =================================================
            // GENERATE CHAMELEON HASH
            // =================================================

            setMessage(
                "Generating Chameleon Hash..."
            );


            const hashResponse =
                await fetch(
                    `${BACKEND_URL}/generateHash`,
                    {

                        method: "POST",

                        headers: {

                            "Content-Type":
                                "application/json"

                        },

                        body:
                            JSON.stringify({

                                survey:
                                    form.survey.trim(),

                                area:
                                    form.area.trim(),

                                latitude:
                                    latitudeScaled,

                                longitude:
                                    longitudeScaled,

                                document:
                                    form.documentHash

                            })

                        }
                    );


            let hashResult;


            try {

                hashResult =
                    await hashResponse.json();

            }
            catch {

                throw new Error(
                    "Chameleon hash server returned an invalid response."
                );

            }


            if (
                !hashResponse.ok
            ) {

                throw new Error(
                    hashResult.error ||
                    "Chameleon hash generation failed."
                );

            }


            if (
                !hashResult.hash
            ) {

                throw new Error(
                    "Chameleon hash was not returned."
                );

            }


            if (
                hashResult.checkValue ===
                    undefined ||
                hashResult.checkValue ===
                    null
            ) {

                throw new Error(
                    "Chameleon check value was not returned."
                );

            }


            if (
                hashResult.m ===
                    undefined ||
                hashResult.r ===
                    undefined
            ) {

                throw new Error(
                    "Chameleon m/r values were not returned."
                );

            }


            console.log(
                "Original Chameleon Hash:",
                hashResult.hash
            );


            // =================================================
            // SCALE COORDINATES
            // =================================================

            console.log(
                "Latitude:",
                latitude
            );


            console.log(
                "Latitude scaled:",
                latitudeScaled
            );


            console.log(
                "Longitude:",
                longitude
            );


            console.log(
                "Longitude scaled:",
                longitudeScaled
            );


            // =================================================
            // SUBMIT TO BLOCKCHAIN
            // =================================================

            setMessage(
                "Submitting land registration to blockchain..."
            );


            const transaction =
                await contract.submitLandRegistration(

                    form.survey.trim(),

                    form.area.trim(),

                    latitudeScaled,

                    longitudeScaled,

                    form.documentHash,

                    hashResult.hash,

                    String(
                        hashResult.checkValue
                    )

                );


            console.log(
                "Transaction:",
                transaction.hash
            );


            setMessage(
                `Registration pending · ${transaction.hash}`
            );


            const receipt =
                await transaction.wait();


            console.log(
                "Transaction confirmed:",
                receipt.hash
            );


            // =================================================
            // GET LAND ID
            // =================================================

            onConfirmed();
            const landId = getSubmittedLandId(receipt, contract);
            setConfirmedRegistration({ landId, hashResult });
            await finishRegistration(landId, hashResult);

        }
        catch (err) {

            console.error(
                "Registration error:",
                err
            );


            setMessage("");
            setError(getErrorMessage(err));

        }
        finally {

            setSubmitting(false);

        }

    }


    // =====================================================
    // UI
    // =====================================================

    return (

        <div
            style={{
                width: "min(1000px, 92%)",
                margin: "40px auto"
            }}
        >

            <h2>
                Register Land
            </h2>


            <p>
                Submit your land parcel for
                3-of-5 Government Verification.
            </p>


            {/* ================================================= */}
            {/* ERROR */}
            {/* ================================================= */}

            {error && (

                <div
                    style={{
                        color: "#b00020",
                        background: "#ffecec",
                        border:
                            "1px solid #b00020",
                        padding: "12px",
                        borderRadius: "8px",
                        marginBottom: "15px"
                    }}
                >

                    <b>
                        Error:
                    </b>

                    <br />

                    {error}

                </div>

            )}


            {/* ================================================= */}
            {/* STATUS MESSAGE */}
            {/* ================================================= */}

            {message && (

                <div
                    style={{
                        background: "#f1f5f9",
                        border:
                            "1px solid #cbd5e1",
                        padding: "12px",
                        borderRadius: "8px",
                        marginBottom: "15px"
                    }}
                >

                    {message}

                </div>

            )}


            {/* ================================================= */}
            {/* FORM */}
            {/* ================================================= */}

            <div
                style={{
                    display: "grid",
                    gap: "15px"
                }}
            >

                {/* ============================================= */}
                {/* SURVEY NUMBER */}
                {/* ============================================= */}

                <div>

                    <label>

                        <b>
                            Survey Number
                        </b>

                    </label>


                    <input

                        type="text"

                        name="survey"

                        value={
                            form.survey
                        }

                        onChange={
                            handleChange
                        }

                        placeholder="e.g. 432"

                        disabled={
                            uploading ||
                            submitting
                        }

                        style={{
                            width: "100%",
                            padding: "10px",
                            boxSizing:
                                "border-box"
                        }}

                    />

                </div>


                {/* ============================================= */}
                {/* AREA */}
                {/* ============================================= */}

                <div>

                    <label>

                        <b>
                            Area
                        </b>

                    </label>


                    <input

                        type="text"

                        name="area"

                        value={
                            form.area
                        }

                        onChange={
                            handleChange
                        }

                        placeholder="e.g. 120 sq m"

                        disabled={
                            uploading ||
                            submitting
                        }

                        style={{
                            width: "100%",
                            padding: "10px",
                            boxSizing:
                                "border-box"
                        }}

                    />

                </div>


                {/* ============================================= */}
                {/* MAP */}
                {/* ============================================= */}

                <div>

                    <h3>
                        Parcel Location
                    </h3>


                    <p>
                        Click on the map to
                        select the parcel location.
                    </p>


                    <LandMap

                        selectable={
                            true
                        }

                        selectedLocation={
                            selectedLocation
                        }

                        onLocationSelect={
                            handleLocationSelect
                        }

                        lands={[]}

                        center={[
                            20.5937,
                            78.9629
                        ]}

                        zoom={5}

                        height="450px"

                    />

                </div>


                {/* ============================================= */}
                {/* COORDINATES */}
                {/* ============================================= */}

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns:
                            "1fr 1fr",
                        gap: "15px"
                    }}
                >

                    <div>

                        <label>

                            <b>
                                Latitude
                            </b>

                        </label>


                        <input

                            type="text"

                            value={
                                form.latitude
                            }

                            readOnly

                            placeholder="Click map"

                            style={{
                                width: "100%",
                                padding: "10px",
                                boxSizing:
                                    "border-box"
                            }}

                        />

                    </div>


                    <div>

                        <label>

                            <b>
                                Longitude
                            </b>

                        </label>


                        <input

                            type="text"

                            value={
                                form.longitude
                            }

                            readOnly

                            placeholder="Click map"

                            style={{
                                width: "100%",
                                padding: "10px",
                                boxSizing:
                                    "border-box"
                            }}

                        />

                    </div>

                </div>


                {/* ============================================= */}
                {/* DOCUMENT */}
                {/* ============================================= */}

                <div>

                    <h3>
                        Supporting Document
                    </h3>


                    <input

                        key={fileInputKey}
                        type="file"

                        accept="
                            .pdf,
                            .png,
                            .jpg,
                            .jpeg
                        "

                        onChange={
                            handleFile
                        }

                        disabled={
                            uploading ||
                            submitting
                        }

                    />


                    {uploading && (

                        <p>
                            Uploading document
                            and calculating SHA-256...
                        </p>

                    )}

                </div>


                {/* ============================================= */}
                {/* DOCUMENT HASH */}
                {/* ============================================= */}

                {form.documentHash && (

                    <div>

                        <p>

                            <b>
                                Document SHA-256
                            </b>

                        </p>


                        <textarea

                            readOnly

                            value={
                                form.documentHash
                            }

                            rows={3}

                            style={{
                                width: "100%",
                                boxSizing:
                                    "border-box"
                            }}

                        />

                    </div>

                )}


                {/* ============================================= */}
                {/* UPLOAD PATH */}
                {/* ============================================= */}

                {form.documentPath && (

                    <div>

                        <p>

                            <b>
                                Uploaded File
                            </b>

                        </p>


                        <code
                            style={{
                                wordBreak:
                                    "break-all"
                            }}
                        >

                            {form.documentPath}

                        </code>

                    </div>

                )}


                {/* ============================================= */}
                {/* SUBMIT BUTTON */}
                {/* ============================================= */}

                <button

                    type="button"

                    onClick={
                        submitLand
                    }

                    disabled={
                        uploading ||
                        submitting
                    }

                    style={{
                        padding:
                            "12px 20px",

                        cursor:
                            uploading ||
                            submitting
                                ? "not-allowed"
                                : "pointer"
                    }}

                >

                    {uploading

                        ? "Uploading Document..."

                        : submitting

                            ? "Submitting..."

                            : confirmedRegistration ? "Retry Saving Correction Data" : "Submit for Government Verification"

                    }

                </button>

            </div>

        </div>

    );

}