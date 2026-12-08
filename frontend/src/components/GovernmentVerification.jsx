import { useEffect, useState } from "react";
import { getErrorMessage, getWeb3Contract } from "../utils/web3";


// =====================================================
// STATUS VALUES FROM CURRENT LANDREGISTRY CONTRACT
// =====================================================
//
// 0 = Active
// 1 = PendingRegistration
// 2 = PendingCorrection
//
// =====================================================

const STATUS = {
    ACTIVE: 0,
    PENDING_REGISTRATION: 1,
    PENDING_CORRECTION: 2
};


export default function GovernmentVerification({ revision, onConfirmed }) {

    // =================================================
    // STATE
    // =================================================

    const [threshold, setThreshold] = useState(null);
    const [message, setMessage] = useState("");
    const [lands, setLands] = useState([]);

    const [wallet, setWallet] = useState("");

    const [contractAddress, setContractAddress] =
        useState("");

    const [chainId, setChainId] =
        useState("");

    const [landCount, setLandCount] =
        useState(0);

    const [isOfficial, setIsOfficial] =
        useState(false);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState("");

    const [approvingId, setApprovingId] =
        useState(null);


    function getStatusText(status) {

        if (
            status ===
            STATUS.ACTIVE
        ) {

            return "ACTIVE";

        }


        if (
            status ===
            STATUS.PENDING_REGISTRATION
        ) {

            return "PENDING REGISTRATION";

        }


        if (
            status ===
            STATUS.PENDING_CORRECTION
        ) {

            return "PENDING CORRECTION";

        }


        return "UNKNOWN";

    }


    // =================================================
    // LOAD GOVERNMENT PANEL
    // =================================================

    async function loadLands() {

        try {

            setLoading(true);

            setError("");


            // =============================================
            // CONNECT TO CURRENT CONTRACT
            // =============================================

            const {
                contract,
                address,
                chainId: currentChainId
            } =
                await getWeb3Contract();


            console.log(
                "========================================"
            );

            console.log(
                "GOVERNMENT PANEL"
            );

            console.log(
                "Wallet:",
                address
            );

            console.log(
                "Contract:",
                contract.target
            );

            console.log(
                "Chain ID:",
                currentChainId
            );


            setWallet(
                address
            );

            setContractAddress(
                contract.target
            );

            setChainId(
                String(currentChainId)
            );


            // =============================================
            // CHECK OFFICIAL
            // =============================================

            const official =
                await contract.officials(
                    address
                );


            console.log(
                "Is Official:",
                official
            );


            setIsOfficial(Boolean(official));
            setThreshold(Number(await contract.approvalThreshold()));


            // =============================================
            // GET LAND COUNT
            // =============================================

            const count =
                Number(
                    await contract.landCount()
                );


            console.log(
                "Land Count:",
                count
            );


            setLandCount(
                count
            );


            // =============================================
            // READ ALL LAND RECORDS
            // =============================================

            const pendingLands = [];


            for (
                let id = 1;
                id <= count;
                id++
            ) {

                try {

                    const land =
                        await contract.getLand(
                            id
                        );


                    console.log(
                        "Raw Land:",
                        id,
                        land
                    );


                    // =====================================
                    // CURRENT LANDRECORD ORDER
                    // =====================================
                    //
                    // 0  id
                    // 1  owner
                    // 2  surveyNumber
                    // 3  area
                    // 4  latitude
                    // 5  longitude
                    // 6  documentHash
                    // 7  chameleonHash
                    // 8  checkValue
                    // 9  overlapFlag
                    // 10 status
                    // 11 rejected
                    // 12 verifiedBy
                    //
                    // =====================================


                    const approvalCount =
                        Number(
                            await contract
                                .getRegistrationApprovalCount(
                                    id
                                )
                        );


                    const formattedLand = {

                        id:
                            Number(
                                land.id
                            ),

                        owner:
                            land.owner,

                        surveyNumber:
                            land.surveyNumber,

                        area:
                            land.area,

                        latitude:
                            Number(
                                land.latitude
                            ) / 1000000,

                        longitude:
                            Number(
                                land.longitude
                            ) / 1000000,

                        documentHash:
                            land.documentHash,

                        chameleonHash:
                            land.chameleonHash,

                        checkValue:
                            land.checkValue,

                        overlapFlag:
                            Boolean(
                                land.overlapFlag
                            ),

                        status:
                            Number(
                                land.status
                            ),

                        rejected:
                            Boolean(
                                land.rejected
                            ),

                        verifiedBy:
                            land.verifiedBy,

                        voted: official && Number(land.status) === STATUS.PENDING_REGISTRATION &&
                            await contract.hasApprovedRegistration(id, address),

                        approvals: approvalCount

                    };


                    console.log(
                        "Formatted Land:",
                        formattedLand
                    );


                    // =====================================
                    // ONLY PENDING REGISTRATIONS
                    // =====================================

                    if (

                        formattedLand.status ===
                        STATUS.PENDING_REGISTRATION

                        &&

                        !formattedLand.rejected

                    ) {

                        pendingLands.push(
                            formattedLand
                        );

                    }

                }
                catch (err) {

                    console.error(
                        `Could not read land #${id}:`,
                        err
                    );

                }

            }


            setLands(
                pendingLands
            );


            console.log(
                "Pending Lands:",
                pendingLands
            );


            console.log(
                "========================================"
            );

        }
        catch (err) {

            console.error(
                "Government panel loading failed:",
                err
            );


            setError(
                getErrorMessage(
                    err
                )
            );

        }
        finally {

            setLoading(false);

        }

    }


    // =================================================
    // APPROVE LAND
    // =================================================

    async function approveLand(
        landId
    ) {

        try {

            setApprovingId(
                landId
            );

            setError("");


            // =============================================
            // CONNECT
            // =============================================

            const {
                contract,
                address
            } =
                await getWeb3Contract();


            // =============================================
            // VERIFY OFFICIAL
            // =============================================

            const official =
                await contract.officials(
                    address
                );


            if (!official) {

                throw new Error(
                    "Connected wallet is not a registered government official."
                );

            }


            // =============================================
            // READ CURRENT LAND
            // =============================================

            const land =
                await contract.getLand(
                    landId
                );


            const status =
                Number(
                    land.status
                );


            if (
                status !==
                STATUS.PENDING_REGISTRATION
            ) {

                throw new Error(
                    "This land is no longer pending registration."
                );

            }


            setMessage("Confirm the registration approval in MetaMask…");
            const tx = await contract.approveLandRegistration(landId);
            setMessage(`Registration approval pending · ${tx.hash}`);
            await tx.wait();
            setMessage(`Approval confirmed for Land #${landId}.`);
            onConfirmed();

        }
        catch (err) {

            setMessage("");
            console.error(
                "Approval failed:",
                err
            );


            setError(
                getErrorMessage(
                    err
                )
            );

        }
        finally {

            setApprovingId(
                null
            );

        }

    }


    // =================================================
    // INITIAL LOAD
    // =================================================

    useEffect(() => {
        const task = window.setTimeout(loadLands, 0);
        return () => window.clearTimeout(task);
    }, [revision]);


    // =================================================
    // UI
    // =================================================

    return (

        <div
            style={{

                maxWidth:
                    "1100px",

                margin:
                    "40px auto",

                padding:
                    "20px"

            }}
        >

            <h2>
                Government Land Verification
            </h2>


            <p>

                Government officials review
                pending land registrations
                using on-chain government approvals.

            </p>


            {/* ================================================= */}
            {/* BLOCKCHAIN STATUS */}
            {/* ================================================= */}

            <div
                style={{

                    border:
                        "1px solid #ccc",

                    borderRadius:
                        "10px",

                    padding:
                        "20px",

                    marginBottom:
                        "25px",

                    background:
                        "#f7f7f7"

                }}
            >

                <h3>
                    Blockchain Status
                </h3>


                <p
                    style={{
                        wordBreak:
                            "break-all"
                    }}
                >

                    <b>
                        Connected Wallet:
                    </b>

                    <br />

                    {wallet ||
                        "Not connected"}

                </p>


                <p
                    style={{
                        wordBreak:
                            "break-all"
                    }}
                >

                    <b>
                        Contract Address:
                    </b>

                    <br />

                    {contractAddress ||
                        "Not loaded"}

                </p>


                <p>

                    <b>
                        Chain ID:
                    </b>

                    {" "}

                    {chainId ||
                        "Not loaded"}

                </p>


                <p>

                    <b>
                        Total Land Records:
                    </b>

                    {" "}

                    {landCount}

                </p>


                <p>

                    <b>
                        Government Official:
                    </b>

                    {" "}

                    {isOfficial

                        ? "YES"

                        : "NO"

                    }

                </p>

            </div>


            {/* ================================================= */}
            {/* ERROR */}
            {/* ================================================= */}

            {error && (

                <div
                    style={{

                        border:
                            "1px solid red",

                        background:
                            "#fff0f0",

                        color:
                            "#a00000",

                        padding:
                            "15px",

                        borderRadius:
                            "8px",

                        marginBottom:
                            "20px"

                    }}
                >

                    <b>
                        Error
                    </b>


                    <p>
                        {error}
                    </p>

                </div>

            )}


            {/* ================================================= */}
            {/* NOT OFFICIAL */}
            {/* ================================================= */}

            {!loading &&
                !isOfficial && (

                    <div
                        style={{

                            border:
                                "1px solid red",

                            background:
                                "#fff5f5",

                            padding:
                                "20px",

                            borderRadius:
                                "10px",

                            marginBottom:
                                "20px"

                        }}
                    >

                        <h3>
                            Not a Government Official
                        </h3>


                        <p>

                            The connected MetaMask
                            account is not registered
                            as a government official in
                            the current contract.

                        </p>


                        <p
                            style={{
                                wordBreak:
                                    "break-all"
                            }}
                        >

                            Wallet:

                            <br />

                            {wallet}

                        </p>

                    </div>

                )}


            {/* ================================================= */}
            {/* LOADING */}
            {/* ================================================= */}

            {loading && (

                <div>

                    <p>
                        Loading pending land
                        registrations...
                    </p>

                </div>

            )}


            {/* ================================================= */}
            {/* NO PENDING REQUESTS */}
            {/* ================================================= */}

            {!loading &&
                isOfficial &&
                lands.length === 0 && (

                    <div
                        style={{

                            border:
                                "1px solid #ccc",

                            borderRadius:
                                "10px",

                            padding:
                                "25px",

                            marginBottom:
                                "20px"

                        }}
                    >

                        <h3>
                            No Pending Registrations
                        </h3>


                        <p>

                            There are currently
                            no land records waiting
                            for registration approval.

                        </p>


                        <button
                            onClick={
                                loadLands
                            }
                        >

                            Refresh

                        </button>

                    </div>

                )}


            {/* ================================================= */}
            {/* PENDING LAND RECORDS */}
            {/* ================================================= */}

            {message && <p role="status" style={{ overflowWrap: "anywhere" }}>{message}</p>}

            {lands.map(
                land => (

                    <div
                        key={
                            land.id
                        }
                        style={{

                            border:

                                land.overlapFlag

                                    ? "3px solid red"

                                    : "1px solid #999",

                            borderRadius:
                                "12px",

                            padding:
                                "20px",

                            marginBottom:
                                "25px",

                            background:

                                land.overlapFlag

                                    ? "#fff5f5"

                                    : "#ffffff"

                        }}
                    >

                        {/* ===================================== */}
                        {/* TITLE */}
                        {/* ===================================== */}

                        <div
                            style={{

                                display:
                                    "flex",

                                justifyContent:
                                    "space-between",

                                alignItems:
                                    "center",

                                flexWrap:
                                    "wrap",

                                gap:
                                    "10px"

                            }}
                        >

                            <h2>
                                Land #{land.id}
                            </h2>


                            <span
                                style={{

                                    padding:
                                        "8px 14px",

                                    borderRadius:
                                        "20px",

                                    background:
                                        "#eee"

                                }}
                            >

                                {
                                    getStatusText(
                                        land.status
                                    )
                                }

                            </span>

                        </div>


                        {/* ===================================== */}
                        {/* OVERLAP */}
                        {/* ===================================== */}

                        {land.overlapFlag && (

                            <div
                                style={{

                                    border:
                                        "2px solid red",

                                    background:
                                        "#ffe0e0",

                                    color:
                                        "#a00000",

                                    padding:
                                        "15px",

                                    borderRadius:
                                        "8px",

                                    margin:
                                        "15px 0"

                                }}
                            >

                                <h3>
                                    OVERLAP DETECTED
                                </h3>


                                <p>

                                    This parcel is within
                                    the configured proximity
                                    threshold of another
                                    active or pending parcel.

                                </p>


                                <b>

                                    Manual government
                                    review required.

                                </b>

                            </div>

                        )}


                        {/* ===================================== */}
                        {/* OWNER */}
                        {/* ===================================== */}

                        <p
                            style={{
                                wordBreak:
                                    "break-all"
                            }}
                        >

                            <b>
                                Owner:
                            </b>

                            <br />

                            {land.owner}

                        </p>


                        {/* ===================================== */}
                        {/* SURVEY */}
                        {/* ===================================== */}

                        <p>

                            <b>
                                Survey Number:
                            </b>

                            {" "}

                            {land.surveyNumber}

                        </p>


                        {/* ===================================== */}
                        {/* AREA */}
                        {/* ===================================== */}

                        <p>

                            <b>
                                Area:
                            </b>

                            {" "}

                            {land.area}

                        </p>


                        {/* ===================================== */}
                        {/* COORDINATES */}
                        {/* ===================================== */}

                        <div
                            style={{

                                border:
                                    "1px solid #ddd",

                                padding:
                                    "12px",

                                borderRadius:
                                    "8px",

                                margin:
                                    "15px 0"

                            }}
                        >

                            <b>
                                Parcel Coordinates
                            </b>


                            <p>

                                Latitude:

                                {" "}

                                {land.latitude.toFixed(
                                    6
                                )}

                            </p>


                            <p>

                                Longitude:

                                {" "}

                                {land.longitude.toFixed(
                                    6
                                )}

                            </p>

                        </div>


                        {/* ===================================== */}
                        {/* DOCUMENT HASH */}
                        {/* ===================================== */}

                        <p>

                            <b>
                                Document SHA-256:
                            </b>

                        </p>


                        <div
                            style={{

                                wordBreak:
                                    "break-all",

                                padding:
                                    "12px",

                                background:
                                    "#f5f5f5",

                                borderRadius:
                                    "6px",

                                marginBottom:
                                    "15px"

                            }}
                        >

                            {land.documentHash}

                        </div>


                        {/* ===================================== */}
                        {/* CHAMELEON HASH */}
                        {/* ===================================== */}

                        <p>

                            <b>
                                Chameleon Hash:
                            </b>

                        </p>


                        <div
                            style={{

                                wordBreak:
                                    "break-all",

                                padding:
                                    "12px",

                                background:
                                    "#f5f5f5",

                                borderRadius:
                                    "6px",

                                marginBottom:
                                    "15px"

                            }}
                        >

                            {land.chameleonHash}

                        </div>


                        {/* ===================================== */}
                        {/* CHECK VALUE */}
                        {/* ===================================== */}

                        <p
                            style={{
                                wordBreak:
                                    "break-all"
                            }}
                        >

                            <b>
                                Check Value:
                            </b>

                            <br />

                            {land.checkValue}

                        </p>


                        {/* ===================================== */}
                        {/* APPROVAL COUNT */}
                        {/* ===================================== */}

                        <div
                            style={{

                                border:
                                    "1px solid #ddd",

                                padding:
                                    "15px",

                                borderRadius:
                                    "8px",

                                margin:
                                    "20px 0"

                            }}
                        >

                            <h3>
                                Government Approvals
                            </h3>


                            <p>

                                <b>
                                    Current Votes:
                                </b>

                                {" "}

                                {land.approvals}
                                /{threshold}

                            </p>


                            <p>

                                {land.approvals >= threshold

                                    ? "Approval threshold reached."

                                    : `${threshold - land.approvals} more approval(s) required.`

                                }

                            </p>

                        </div>


                        {/* ===================================== */}
                        {/* APPROVE BUTTON */}
                        {/* ===================================== */}

                        {isOfficial && (

                            <button

                                type="button"

                                onClick={() =>
                                    approveLand(
                                        land.id
                                    )
                                }

                                disabled={land.voted || approvingId !== null || loading}

                                style={{

                                    padding:
                                        "12px 22px",

                                    fontSize:
                                        "16px",

                                    cursor:
                                        approvingId ===
                                        land.id

                                            ? "not-allowed"

                                            : "pointer"

                                }}

                            >

                                {land.voted ? "Already Approved" : approvingId ===
                                    land.id

                                    ? "Approving..."

                                    : "Approve Land"

                                }

                            </button>

                        )}

                    </div>

                )
            )}


            {/* ================================================= */}
            {/* REFRESH */}
            {/* ================================================= */}

            {!loading && (

                <button

                    type="button"

                    onClick={
                        loadLands
                    }

                    style={{

                        marginTop:
                            "10px",

                        padding:
                            "11px 20px"

                    }}

                >

                    Refresh Government Panel

                </button>

            )}

        </div>

    );

}