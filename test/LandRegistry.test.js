const { expect } = require("chai");

describe("GeoChain-Redact LandRegistry", function () {

    let registry;

    let admin;
    let owner;

    let official1;
    let official2;
    let official3;
    let official4;
    let official5;


    // =====================================================
    // BEFORE EACH TEST
    // =====================================================

    beforeEach(async function () {

        [
            admin,
            owner,
            official1,
            official2,
            official3,
            official4,
            official5
        ] = await ethers.getSigners();


        const LandRegistry =
            await ethers.getContractFactory(
                "LandRegistry"
            );


        registry =
            await LandRegistry.deploy([
                official1.address,
                official2.address,
                official3.address,
                official4.address,
                official5.address
            ]);


        await registry.waitForDeployment();

    });


    // =====================================================
    // HELPER
    // =====================================================

    async function submitLand(
        signer,
        latitude = 28000000,
        longitude = 77000000,
        survey = "SURVEY-001"
    ) {

        /*
         * The contract creates the land ID
         * sequentially.
         *
         * Therefore:
         *
         * current landCount + 1
         *
         * is the ID of the new submission.
         */

        const currentCount =
            await registry.landCount();

        const nextLandId =
            currentCount + 1n;


        const tx =
            await registry
                .connect(signer)
                .submitLandRegistration(

                    survey,

                    "1000 sq ft",

                    latitude,

                    longitude,

                    "sha256-document",

                    "0xabc123",

                    "10"

                );


        await tx.wait();


        return Number(nextLandId);

    }


    // =====================================================
    // TEST 1
    // 3 OF 5 REGISTRATION APPROVAL
    // =====================================================

    it(
        "should activate land after 3 different officials approve",
        async function () {

            const landId =
                await submitLand(
                    owner
                );


            let land =
                await registry.getLand(
                    landId
                );


            // PendingRegistration = 1
            expect(
                land.status
            ).to.equal(1);


            expect(
                await registry.getRegistrationApprovalCount(
                    landId
                )
            ).to.equal(0);


            // -------------------------------------------------
            // Official 1
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveLandRegistration(
                    landId
                );


            expect(
                await registry.getRegistrationApprovalCount(
                    landId
                )
            ).to.equal(1);


            // -------------------------------------------------
            // Official 2
            // -------------------------------------------------

            await registry
                .connect(official2)
                .approveLandRegistration(
                    landId
                );


            expect(
                await registry.getRegistrationApprovalCount(
                    landId
                )
            ).to.equal(2);


            // -------------------------------------------------
            // Official 3
            // -------------------------------------------------

            await registry
                .connect(official3)
                .approveLandRegistration(
                    landId
                );


            land =
                await registry.getLand(
                    landId
                );


            expect(
                await registry.getRegistrationApprovalCount(
                    landId
                )
            ).to.equal(3);


            // Active = 0

            expect(
                land.status
            ).to.equal(0);


            expect(
                land.owner
            ).to.equal(
                owner.address
            );

        }
    );


    // =====================================================
    // TEST 2
    // DUPLICATE VOTE
    // =====================================================

    it(
        "should reject duplicate approval from the same official",
        async function () {

            const landId =
                await submitLand(
                    owner
                );


            await registry
                .connect(official1)
                .approveLandRegistration(
                    landId
                );


            await expect(

                registry
                    .connect(official1)
                    .approveLandRegistration(
                        landId
                    )

            ).to.be.revertedWith(
                "Official already approved"
            );

        }
    );


    // =====================================================
    // TEST 3
    // NON-OFFICIAL CANNOT APPROVE
    // =====================================================

    it(
        "should reject approval from a non-official",
        async function () {

            const landId =
                await submitLand(
                    owner
                );


            await expect(

                registry
                    .connect(owner)
                    .approveLandRegistration(
                        landId
                    )

            ).to.be.revertedWith(
                "Not an official"
            );

        }
    );


    // =====================================================
    // TEST 4
    // OVERLAP DETECTION
    // =====================================================

    it(
        "should flag a parcel when coordinates overlap",
        async function () {

            const threshold =
                await registry.overlapThreshold();


            console.log(
                "\nOverlap threshold:",
                threshold.toString()
            );


            // -------------------------------------------------
            // First parcel
            // -------------------------------------------------

            const firstLandId =
                await submitLand(
                    owner,
                    28000000,
                    77000000,
                    "SURVEY-001"
                );


            const firstLand =
                await registry.getLand(
                    firstLandId
                );


            console.log(
                "First land ID:",
                firstLandId
            );

            console.log(
                "First land status:",
                firstLand.status.toString()
            );


            // -------------------------------------------------
            // Direct overlap check
            //
            // Difference:
            //
            // latitude  = 500
            // longitude = 500
            //
            // threshold = 1000
            //
            // Therefore overlap = true.
            // -------------------------------------------------

            const directCheck =
                await registry.checkOverlap(
                    28000500,
                    77000500,
                    0
                );


            console.log(
                "Direct overlap check:",
                directCheck
            );


            expect(
                directCheck
            ).to.equal(true);


            // -------------------------------------------------
            // Second parcel
            // -------------------------------------------------

            const secondLandId =
                await submitLand(
                    owner,
                    28000500,
                    77000500,
                    "SURVEY-002"
                );


            const secondLand =
                await registry.getLand(
                    secondLandId
                );


            console.log(
                "Second land ID:",
                secondLandId
            );

            console.log(
                "Second land latitude:",
                secondLand.latitude.toString()
            );

            console.log(
                "Second land longitude:",
                secondLand.longitude.toString()
            );

            console.log(
                "Second land overlapFlag:",
                secondLand.overlapFlag
            );


            expect(
                threshold
            ).to.equal(1000);


            expect(
                secondLand.overlapFlag
            ).to.equal(true);

        }
    );


    // =====================================================
    // TEST 5
    // NON-OVERLAPPING PARCEL
    // =====================================================

    it(
        "should not flag a sufficiently distant parcel",
        async function () {

            await submitLand(
                owner,
                28000000,
                77000000,
                "SURVEY-001"
            );


            const secondLandId =
                await submitLand(
                    owner,
                    28100000,
                    77100000,
                    "SURVEY-002"
                );


            const secondLand =
                await registry.getLand(
                    secondLandId
                );


            expect(
                secondLand.overlapFlag
            ).to.equal(false);

        }
    );


    // =====================================================
    // TEST 6
    // OWNER CAN REQUEST CORRECTION
    // =====================================================

    it(
        "should create a pending correction for the owner",
        async function () {

            const landId =
                await submitLand(
                    owner
                );


            // -------------------------------------------------
            // Activate registration
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveLandRegistration(
                    landId
                );


            await registry
                .connect(official2)
                .approveLandRegistration(
                    landId
                );


            await registry
                .connect(official3)
                .approveLandRegistration(
                    landId
                );


            // -------------------------------------------------
            // Request correction
            // -------------------------------------------------

            await registry
                .connect(owner)
                .requestCorrection(

                    landId,

                    "1200 sq ft",

                    28010000,

                    77010000,

                    "new-document-sha256",

                    "Court ordered correction",

                    "45"

                );


            const land =
                await registry.getLand(
                    landId
                );


            // PendingCorrection = 2

            expect(
                land.status
            ).to.equal(2);


            const correction =
                await registry.getCorrection(
                    1
                );


            /*
             * getCorrection()
             *
             * [0] = correctionId
             * [1] = landId
             * [2] = owner
             * [3] = newArea
             * [4] = newLatitude
             * [5] = newLongitude
             * [6] = newDocumentHash
             * [7] = reason
             * ...
             *
             * The exact tuple depends on the current
             * Solidity contract ABI.
             */


            expect(
                correction[1]
            ).to.equal(
                landId
            );


            expect(
                correction[3]
            ).to.equal(
                "1200 sq ft"
            );


            expect(
                correction[7]
            ).to.equal(
                "Court ordered correction"
            );

        }
    );


    // =====================================================
    // TEST 7
    // CORRECTION REQUIRES 3 OFFICIALS
    // =====================================================

    it(
        "should execute correction after 3 official approvals",
        async function () {

            const landId =
                await submitLand(
                    owner
                );


            // -------------------------------------------------
            // Registration approval
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveLandRegistration(
                    landId
                );


            await registry
                .connect(official2)
                .approveLandRegistration(
                    landId
                );


            await registry
                .connect(official3)
                .approveLandRegistration(
                    landId
                );


            // -------------------------------------------------
            // Original land
            // -------------------------------------------------

            const before =
                await registry.getLand(
                    landId
                );


            const originalHash =
                before.chameleonHash;


            // -------------------------------------------------
            // Correction
            // -------------------------------------------------

            await registry
                .connect(owner)
                .requestCorrection(

                    landId,

                    "1200 sq ft",

                    28010000,

                    77010000,

                    "corrected-document",

                    "Resurvey",

                    "45"

                );


            // -------------------------------------------------
            // Official 1
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveCorrection(
                    1
                );


            // -------------------------------------------------
            // Official 2
            // -------------------------------------------------

            await registry
                .connect(official2)
                .approveCorrection(
                    1
                );


            // -------------------------------------------------
            // Official 3
            // -------------------------------------------------

            await registry
                .connect(official3)
                .approveCorrection(
                    1
                );


            // -------------------------------------------------
            // Updated land
            // -------------------------------------------------

            const after =
                await registry.getLand(
                    landId
                );


            // Must be Active again

            expect(
                after.status
            ).to.equal(0);


            // -------------------------------------------------
            // Chameleon hash must remain identical
            // -------------------------------------------------

            expect(
                after.chameleonHash
            ).to.equal(
                originalHash
            );


            // -------------------------------------------------
            // Corrected fields changed
            // -------------------------------------------------

            expect(
                after.area
            ).to.equal(
                "1200 sq ft"
            );


            expect(
                after.checkValue
            ).to.equal(
                "45"
            );

        }
    );


    // =====================================================
    // TEST 8
    // NON-OWNER CANNOT REQUEST CORRECTION
    // =====================================================

    it(
        "should reject correction from a non-owner",
        async function () {

            const landId =
                await submitLand(
                    owner
                );


            // -------------------------------------------------
            // Activate registration
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveLandRegistration(
                    landId
                );


            await registry
                .connect(official2)
                .approveLandRegistration(
                    landId
                );


            await registry
                .connect(official3)
                .approveLandRegistration(
                    landId
                );


            // -------------------------------------------------
            // Non-owner tries correction
            // -------------------------------------------------

            await expect(

                registry
                    .connect(official4)
                    .requestCorrection(

                        landId,

                        "1200 sq ft",

                        28010000,

                        77010000,

                        "document",

                        "Invalid owner request",

                        "45"

                    )

            ).to.be.revertedWith(
                "Not land owner"
            );

        }
    );
        // =====================================================
    // RESEARCH TEST
    // CORRECTION AUDIT TRAIL
    // =====================================================

    it(
        "should preserve complete correction audit trail and Chameleon Hash",
        async function () {

            // -------------------------------------------------
            // ORIGINAL LAND
            // -------------------------------------------------

            const landId =
                await submitLand(
                    owner,
                    23840115,
                    80359576,
                    "SURVEY-AUDIT-001"
                );


            // -------------------------------------------------
            // APPROVE REGISTRATION
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveLandRegistration(
                    landId
                );

            await registry
                .connect(official2)
                .approveLandRegistration(
                    landId
                );

            await registry
                .connect(official3)
                .approveLandRegistration(
                    landId
                );


            // -------------------------------------------------
            // READ ORIGINAL STATE
            // -------------------------------------------------

            const originalLand =
                await registry.getLand(
                    landId
                );


            expect(
                originalLand.status
            ).to.equal(0); // Active


            expect(
                originalLand.area
            ).to.equal(
                "1000 sq ft"
            );


            expect(
                originalLand.latitude
            ).to.equal(
                23840115n
            );


            expect(
                originalLand.longitude
            ).to.equal(
                80359576n
            );


            expect(
                originalLand.documentHash
            ).to.equal(
                "sha256-document"
            );


            const originalChameleonHash =
                originalLand.chameleonHash;


            const originalCheckValue =
                originalLand.checkValue;


            // -------------------------------------------------
            // REQUEST CORRECTION
            // -------------------------------------------------

            const correctionTx =
                await registry
                    .connect(owner)
                    .requestCorrection(

                        landId,

                        "900 sq ft",

                        28000500,

                        77000500,

                        "sha256-new-document",

                        "Survey correction",

                        "166"

                    );


            await correctionTx.wait();


            const correctionId =
                await registry.correctionCount();


            expect(
                correctionId
            ).to.equal(1n);


            // -------------------------------------------------
            // READ CORRECTION AUDIT BEFORE EXECUTION
            // -------------------------------------------------

            const pendingAudit =
                await registry.getCorrectionAudit(
                    correctionId
                );


            /*
             * Return structure:
             *
             * [0]  correctionId
             * [1]  landId
             * [2]  owner
             *
             * [3]  oldArea
             * [4]  oldLatitude
             * [5]  oldLongitude
             * [6]  oldDocumentHash
             * [7]  oldChameleonHash
             * [8]  oldCheckValue
             *
             * [9]  newArea
             * [10] newLatitude
             * [11] newLongitude
             * [12] newDocumentHash
             * [13] newCheckValue
             * [14] reason
             *
             * [15] approvalCount
             * [16] executed
             * [17] rejected
             * [18] executionTimestamp
             */


            expect(
                pendingAudit[0]
            ).to.equal(
                correctionId
            );


            expect(
                pendingAudit[1]
            ).to.equal(
                BigInt(landId)
            );


            expect(
                pendingAudit[2]
            ).to.equal(
                owner.address
            );


            // -------------------------------------------------
            // OLD STATE
            // -------------------------------------------------

            expect(
                pendingAudit[3]
            ).to.equal(
                "1000 sq ft"
            );


            expect(
                pendingAudit[4]
            ).to.equal(
                23840115n
            );


            expect(
                pendingAudit[5]
            ).to.equal(
                80359576n
            );


            expect(
                pendingAudit[6]
            ).to.equal(
                "sha256-document"
            );


            expect(
                pendingAudit[7]
            ).to.equal(
                originalChameleonHash
            );


            expect(
                pendingAudit[8]
            ).to.equal(
                originalCheckValue
            );


            // -------------------------------------------------
            // NEW STATE
            // -------------------------------------------------

            expect(
                pendingAudit[9]
            ).to.equal(
                "900 sq ft"
            );


            expect(
                pendingAudit[10]
            ).to.equal(
                28000500n
            );


            expect(
                pendingAudit[11]
            ).to.equal(
                77000500n
            );


            expect(
                pendingAudit[12]
            ).to.equal(
                "sha256-new-document"
            );


            expect(
                pendingAudit[13]
            ).to.equal(
                "166"
            );


            expect(
                pendingAudit[14]
            ).to.equal(
                "Survey correction"
            );


            // -------------------------------------------------
            // BEFORE APPROVALS
            // -------------------------------------------------

            expect(
                pendingAudit[15]
            ).to.equal(
                0n
            );


            expect(
                pendingAudit[16]
            ).to.equal(
                false
            );


            expect(
                pendingAudit[17]
            ).to.equal(
                false
            );


            expect(
                pendingAudit[18]
            ).to.equal(
                0n
            );


            // -------------------------------------------------
            // 3 OFFICIAL APPROVALS
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveCorrection(
                    correctionId
                );


            await registry
                .connect(official2)
                .approveCorrection(
                    correctionId
                );


            await registry
                .connect(official3)
                .approveCorrection(
                    correctionId
                );


            // -------------------------------------------------
            // READ FINAL AUDIT
            // -------------------------------------------------

            const finalAudit =
                await registry.getCorrectionAudit(
                    correctionId
                );


            // -------------------------------------------------
            // APPROVAL / EXECUTION
            // -------------------------------------------------

            expect(
                finalAudit[15]
            ).to.equal(
                3n
            );


            expect(
                finalAudit[16]
            ).to.equal(
                true
            );


            expect(
                finalAudit[17]
            ).to.equal(
                false
            );


            expect(
                finalAudit[18]
            ).to.be
                .greaterThan(0n);


            // -------------------------------------------------
            // VERIFY FINAL LAND
            // -------------------------------------------------

            const correctedLand =
                await registry.getLand(
                    landId
                );


            expect(
                correctedLand.area
            ).to.equal(
                "900 sq ft"
            );


            expect(
                correctedLand.latitude
            ).to.equal(
                28000500n
            );


            expect(
                correctedLand.longitude
            ).to.equal(
                77000500n
            );


            expect(
                correctedLand.documentHash
            ).to.equal(
                "sha256-new-document"
            );


            expect(
                correctedLand.checkValue
            ).to.equal(
                "166"
            );


            // -------------------------------------------------
            // CRITICAL CHAMELEON HASH PROPERTY
            // -------------------------------------------------

            expect(
                correctedLand.chameleonHash
            ).to.equal(
                originalChameleonHash
            );


            expect(
                finalAudit[7]
            ).to.equal(
                correctedLand.chameleonHash
            );


            // -------------------------------------------------
            // AUDIT TRAIL CONSISTENCY
            // -------------------------------------------------

            expect(
                finalAudit[3]
            ).to.equal(
                originalLand.area
            );


            expect(
                finalAudit[4]
            ).to.equal(
                originalLand.latitude
            );


            expect(
                finalAudit[5]
            ).to.equal(
                originalLand.longitude
            );


            expect(
                finalAudit[6]
            ).to.equal(
                originalLand.documentHash
            );


            expect(
                finalAudit[8]
            ).to.equal(
                originalCheckValue
            );


            console.log(
                "\n========================================"
            );

            console.log(
                "CORRECTION AUDIT TEST PASSED"
            );

            console.log(
                "========================================"
            );

            console.log(
                "Land ID:",
                landId
            );

            console.log(
                "Correction ID:",
                correctionId.toString()
            );

            console.log(
                "Old Area:",
                finalAudit[3]
            );

            console.log(
                "New Area:",
                finalAudit[9]
            );

            console.log(
                "Old Document:",
                finalAudit[6]
            );

            console.log(
                "New Document:",
                finalAudit[12]
            );

            console.log(
                "Old Chameleon Hash:",
                finalAudit[7]
            );

            console.log(
                "Final Chameleon Hash:",
                correctedLand.chameleonHash
            );

            console.log(
                "Old Check:",
                finalAudit[8]
            );

            console.log(
                "New Check:",
                finalAudit[13]
            );

            console.log(
                "Approvals:",
                finalAudit[15].toString()
            );

            console.log(
                "Executed:",
                finalAudit[16]
            );

            console.log(
                "========================================\n"
            );

        }
    );
        // =====================================================
    // EXPERIMENT 1
    // 3-OF-5 THRESHOLD SECURITY
    // =====================================================

    it(
        "should prevent correction execution before 3-of-5 approvals",
        async function () {

            // -------------------------------------------------
            // REGISTER LAND
            // -------------------------------------------------

            const landId =
                await submitLand(
                    owner,
                    23840115,
                    80359576,
                    "SURVEY-THRESHOLD-001"
                );


            // -------------------------------------------------
            // ACTIVATE LAND
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveLandRegistration(landId);

            await registry
                .connect(official2)
                .approveLandRegistration(landId);

            await registry
                .connect(official3)
                .approveLandRegistration(landId);


            let land =
                await registry.getLand(landId);


            expect(
                land.status
            ).to.equal(0); // Active


            // -------------------------------------------------
            // CREATE CORRECTION
            // -------------------------------------------------

            await registry
                .connect(owner)
                .requestCorrection(

                    landId,

                    "900 sq ft",

                    28000500,

                    77000500,

                    "sha256-threshold-test",

                    "Threshold security experiment",

                    "166"

                );


            const correctionId =
                await registry.correctionCount();


            // -------------------------------------------------
            // BEFORE APPROVAL
            // -------------------------------------------------

            let correction =
                await registry.getCorrection(
                    correctionId
                );


            expect(
                correction[9]
            ).to.equal(0n); // approvals


            expect(
                correction[10]
            ).to.equal(false); // executed


            // -------------------------------------------------
            // OFFICIAL 1
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveCorrection(
                    correctionId
                );


            correction =
                await registry.getCorrection(
                    correctionId
                );


            console.log(
                "After 1 approval:",
                correction[9].toString(),
                "executed:",
                correction[10]
            );


            expect(
                correction[9]
            ).to.equal(1n);


            expect(
                correction[10]
            ).to.equal(false);


            // -------------------------------------------------
            // VERIFY LAND STILL HAS ORIGINAL STATE
            // -------------------------------------------------

            land =
                await registry.getLand(
                    landId
                );


            expect(
                land.area
            ).to.equal(
                "1000 sq ft"
            );


            // -------------------------------------------------
            // OFFICIAL 2
            // -------------------------------------------------

            await registry
                .connect(official2)
                .approveCorrection(
                    correctionId
                );


            correction =
                await registry.getCorrection(
                    correctionId
                );


            console.log(
                "After 2 approvals:",
                correction[9].toString(),
                "executed:",
                correction[10]
            );


            expect(
                correction[9]
            ).to.equal(2n);


            expect(
                correction[10]
            ).to.equal(false);


            // -------------------------------------------------
            // LAND MUST STILL BE UNCHANGED
            // -------------------------------------------------

            land =
                await registry.getLand(
                    landId
                );


            expect(
                land.area
            ).to.equal(
                "1000 sq ft"
            );


            expect(
                land.latitude
            ).to.equal(
                23840115n
            );


            expect(
                land.longitude
            ).to.equal(
                80359576n
            );


            expect(
                land.documentHash
            ).to.equal(
                "sha256-document"
            );


            // -------------------------------------------------
            // OFFICIAL 3
            // -------------------------------------------------

            await registry
                .connect(official3)
                .approveCorrection(
                    correctionId
                );


            correction =
                await registry.getCorrection(
                    correctionId
                );


            console.log(
                "After 3 approvals:",
                correction[9].toString(),
                "executed:",
                correction[10]
            );


            // -------------------------------------------------
            // NOW EXECUTION MUST HAPPEN
            // -------------------------------------------------

            expect(
                correction[9]
            ).to.equal(3n);


            expect(
                correction[10]
            ).to.equal(true);


            // -------------------------------------------------
            // VERIFY NEW LAND STATE
            // -------------------------------------------------

            land =
                await registry.getLand(
                    landId
                );


            expect(
                land.area
            ).to.equal(
                "900 sq ft"
            );


            expect(
                land.latitude
            ).to.equal(
                28000500n
            );


            expect(
                land.longitude
            ).to.equal(
                77000500n
            );


            expect(
                land.documentHash
            ).to.equal(
                "sha256-threshold-test"
            );


            expect(
                land.checkValue
            ).to.equal(
                "166"
            );


            console.log(
                "\n========================================"
            );

            console.log(
                "EXPERIMENT 1: THRESHOLD SECURITY"
            );

            console.log(
                "========================================"
            );

            console.log(
                "1 approval  -> NOT executed"
            );

            console.log(
                "2 approvals -> NOT executed"
            );

            console.log(
                "3 approvals -> EXECUTED"
            );

            console.log(
                "Final approvals:",
                correction[9].toString()
            );

            console.log(
                "Final executed:",
                correction[10]
            );

            console.log(
                "========================================\n"
            );

        }
    );
        // =====================================================
    // EXPERIMENT 2
    // REJECTED CORRECTION CANNOT EXECUTE
    // =====================================================

    it(
        "should prevent execution of a rejected correction",
        async function () {

            // Register land
            const landId =
                await submitLand(
                    owner,
                    23840115,
                    80359576,
                    "SURVEY-REJECT-001"
                );


            // Activate land with 3 approvals
            await registry
                .connect(official1)
                .approveLandRegistration(landId);

            await registry
                .connect(official2)
                .approveLandRegistration(landId);

            await registry
                .connect(official3)
                .approveLandRegistration(landId);


            // Request correction
            await registry
                .connect(owner)
                .requestCorrection(

                    landId,

                    "800 sq ft",

                    28000500,

                    77000500,

                    "sha256-rejected",

                    "Rejected correction experiment",

                    "200"

                );


            const correctionId =
                await registry.correctionCount();


            // Official rejects correction
            await registry
                .connect(official1)
                .rejectCorrection(
                    correctionId
                );


            let correction =
                await registry.getCorrection(
                    correctionId
                );


            expect(
                correction[10]
            ).to.equal(false); // executed


            expect(
                correction[11]
            ).to.equal(true); // rejected


            // Attempt to approve rejected correction
            await expect(

                registry
                    .connect(official2)
                    .approveCorrection(
                        correctionId
                    )

            ).to.be.revertedWith(
                "Correction rejected"
            );


            // Verify land remains unchanged
            const land =
                await registry.getLand(
                    landId
                );


            expect(
                land.area
            ).to.equal(
                "1000 sq ft"
            );


            expect(
                land.latitude
            ).to.equal(
                23840115n
            );


            expect(
                land.longitude
            ).to.equal(
                80359576n
            );


            expect(
                land.documentHash
            ).to.equal(
                "sha256-document"
            );


            console.log(
                "\n========================================"
            );

            console.log(
                "EXPERIMENT 2: REJECTION SECURITY"
            );

            console.log(
                "========================================"
            );

            console.log(
                "Correction rejected: true"
            );

            console.log(
                "Subsequent approval: REJECTED"
            );

            console.log(
                "Land state unchanged: true"
            );

            console.log(
                "========================================\n"
            );

        }
    );
    it(
    "should preserve the same Chameleon Hash across repeated corrections",
    async function () {

        const landId =
            await submitLand(
                owner,
                23840115,
                80359576,
                "SURVEY-MULTI-001"
            );

        // Activate
        await registry.connect(official1)
            .approveLandRegistration(landId);

        await registry.connect(official2)
            .approveLandRegistration(landId);

        await registry.connect(official3)
            .approveLandRegistration(landId);

        let land =
            await registry.getLand(landId);

        const originalHash =
            land.chameleonHash;

        console.log(
            "Original Hash:",
            originalHash
        );

        // ================================================
        // CORRECTION 1
        // ================================================

        await registry.connect(owner).requestCorrection(
            landId,
            "900 sq ft",
            28000500,
            77000500,
            "document-1",
            "Correction 1",
            "166"
        );

        let correctionId =
            await registry.correctionCount();

        await registry.connect(official1)
            .approveCorrection(correctionId);

        await registry.connect(official2)
            .approveCorrection(correctionId);

        await registry.connect(official3)
            .approveCorrection(correctionId);

        land =
            await registry.getLand(landId);

        expect(land.chameleonHash)
            .to.equal(originalHash);

        expect(land.area)
            .to.equal("900 sq ft");

        console.log(
            "After Correction 1:",
            land.chameleonHash
        );

        // ================================================
        // CORRECTION 2
        // ================================================

        await registry.connect(owner).requestCorrection(
            landId,
            "800 sq ft",
            28000600,
            77000600,
            "document-2",
            "Correction 2",
            "167"
        );

        correctionId =
            await registry.correctionCount();

        await registry.connect(official1)
            .approveCorrection(correctionId);

        await registry.connect(official2)
            .approveCorrection(correctionId);

        await registry.connect(official3)
            .approveCorrection(correctionId);

        land =
            await registry.getLand(landId);

        expect(land.chameleonHash)
            .to.equal(originalHash);

        expect(land.area)
            .to.equal("800 sq ft");

        console.log(
            "After Correction 2:",
            land.chameleonHash
        );

        // ================================================
        // CORRECTION 3
        // ================================================

        await registry.connect(owner).requestCorrection(
            landId,
            "750 sq ft",
            28000700,
            77000700,
            "document-3",
            "Correction 3",
            "168"
        );

        correctionId =
            await registry.correctionCount();

        await registry.connect(official1)
            .approveCorrection(correctionId);

        await registry.connect(official2)
            .approveCorrection(correctionId);

        await registry.connect(official3)
            .approveCorrection(correctionId);

        land =
            await registry.getLand(landId);

        expect(land.chameleonHash)
            .to.equal(originalHash);

        expect(land.area)
            .to.equal("750 sq ft");

        console.log(
            "After Correction 3:",
            land.chameleonHash
        );

        console.log(
            "\n========================================"
        );

        console.log(
            "EXPERIMENT 5: REPEATED CORRECTIONS"
        );

        console.log(
            "========================================"
        );

        console.log(
            "Original Hash == Correction 1: true"
        );

        console.log(
            "Original Hash == Correction 2: true"
        );

        console.log(
            "Original Hash == Correction 3: true"
        );

        console.log(
            "Final Area:",
            land.area
        );

        console.log(
            "========================================\n"
        );
    }
);
// =====================================================
// EXPERIMENT 6
// INPUT / DATA INTEGRITY VALIDATION
// =====================================================

it(
    "should reject invalid correction input data",
    async function () {

        const landId =
            await submitLand(
                owner,
                23840115,
                80359576,
                "SURVEY-INTEGRITY-001"
            );

        // Activate land
        await registry.connect(official1)
            .approveLandRegistration(landId);

        await registry.connect(official2)
            .approveLandRegistration(landId);

        await registry.connect(official3)
            .approveLandRegistration(landId);


        // =================================================
        // INVALID LATITUDE
        // =================================================

        await expect(

            registry.connect(owner).requestCorrection(
                landId,
                "900 sq ft",
                90000001,
                77000500,
                "document-invalid-lat",
                "Invalid latitude test",
                "166"
            )

        ).to.be.revertedWith(
            "Invalid latitude"
        );


        // =================================================
        // INVALID LONGITUDE
        // =================================================

        await expect(

            registry.connect(owner).requestCorrection(
                landId,
                "900 sq ft",
                28000500,
                180000001,
                "document-invalid-lng",
                "Invalid longitude test",
                "166"
            )

        ).to.be.revertedWith(
            "Invalid longitude"
        );


        // =================================================
        // EMPTY AREA
        // =================================================

        await expect(

            registry.connect(owner).requestCorrection(
                landId,
                "",
                28000500,
                77000500,
                "document-empty-area",
                "Empty area test",
                "166"
            )

        ).to.be.revertedWith(
            "Area required"
        );


        // =================================================
        // EMPTY DOCUMENT HASH
        // =================================================

        await expect(

            registry.connect(owner).requestCorrection(
                landId,
                "900 sq ft",
                28000500,
                77000500,
                "",
                "Empty document test",
                "166"
            )

        ).to.be.revertedWith(
            "Document hash required"
        );


        // =================================================
        // EMPTY REASON
        // =================================================

        await expect(

            registry.connect(owner).requestCorrection(
                landId,
                "900 sq ft",
                28000500,
                77000500,
                "document-valid",
                "",
                "166"
            )

        ).to.be.revertedWith(
            "Reason required"
        );


        // =================================================
        // EMPTY CHECK VALUE
        // =================================================

        await expect(

            registry.connect(owner).requestCorrection(
                landId,
                "900 sq ft",
                28000500,
                77000500,
                "document-valid",
                "Empty check value test",
                ""
            )

        ).to.be.revertedWith(
            "Check value required"
        );


        // =================================================
        // VERIFY NO CORRECTION WAS CREATED
        // =================================================

        expect(
            await registry.correctionCount()
        ).to.equal(0n);


        // =================================================
        // VERIFY LAND REMAINS UNCHANGED
        // =================================================

        const land =
            await registry.getLand(landId);


        expect(
            land.area
        ).to.equal(
            "1000 sq ft"
        );


        expect(
            land.latitude
        ).to.equal(
            23840115n
        );


        expect(
            land.longitude
        ).to.equal(
            80359576n
        );


        expect(
            land.documentHash
        ).to.equal(
            "sha256-document"
        );


        console.log(
            "\n========================================"
        );

        console.log(
            "EXPERIMENT 6: INPUT INTEGRITY"
        );

        console.log(
            "========================================"
        );

        console.log(
            "Invalid latitude: BLOCKED"
        );

        console.log(
            "Invalid longitude: BLOCKED"
        );

        console.log(
            "Empty area: BLOCKED"
        );

        console.log(
            "Empty document: BLOCKED"
        );

        console.log(
            "Empty reason: BLOCKED"
        );

        console.log(
            "Empty check value: BLOCKED"
        );

        console.log(
            "Land state unchanged: true"
        );

        console.log(
            "========================================\n"
        );

    }
);
// =====================================================
// EXPERIMENT 7
// END-TO-END GEOCHAIN-REDACT WORKFLOW
// =====================================================

it(
    "should complete the complete registration-to-correction workflow",
    async function () {

        console.log(
            "\n========================================"
        );

        console.log(
            "EXPERIMENT 7: END-TO-END EVALUATION"
        );

        console.log(
            "========================================"
        );


        // =================================================
        // STEP 1 — LAND REGISTRATION
        // =================================================

        const landId =
            await submitLand(
                owner,
                28000000,
                77000000,
                "SURVEY-E2E-001"
            );


        let land =
            await registry.getLand(
                landId
            );


        expect(
            land.status
        ).to.equal(1); // PendingRegistration


        console.log(
            "Step 1: Land registration      PASS"
        );


        // =================================================
        // STEP 2 — GEO OVERLAP DETECTION
        // =================================================

        expect(
            land.overlapFlag
        ).to.equal(false);


        console.log(
            "Step 2: Geo validation          PASS"
        );


        // =================================================
        // STEP 3 — 3-OF-5 REGISTRATION
        // =================================================

        await registry
            .connect(official1)
            .approveLandRegistration(
                landId
            );


        await registry
            .connect(official2)
            .approveLandRegistration(
                landId
            );


        await registry
            .connect(official3)
            .approveLandRegistration(
                landId
            );


        land =
            await registry.getLand(
                landId
            );


        expect(
            await registry.getRegistrationApprovalCount(
                landId
            )
        ).to.equal(3);


        expect(
            land.status
        ).to.equal(0); // Active


        expect(
            land.owner
        ).to.equal(
            owner.address
        );


        console.log(
            "Step 3: 3-of-5 registration     PASS"
        );


        // =================================================
        // STEP 4 — RECORD ORIGINAL STATE
        // =================================================

        const originalArea =
            land.area;

        const originalLatitude =
            land.latitude;

        const originalLongitude =
            land.longitude;

        const originalDocument =
            land.documentHash;

        const originalHash =
            land.chameleonHash;

        const originalCheck =
            land.checkValue;


        console.log(
            "Original Chameleon Hash:",
            originalHash
        );


        // =================================================
        // STEP 5 — OWNER REQUESTS CORRECTION
        // =================================================

        await registry
            .connect(owner)
            .requestCorrection(

                landId,

                "900 sq ft",

                28000500,

                77000500,

                "sha256-e2e-corrected",

                "Survey correction",

                "166"

            );


        const correctionId =
            await registry.correctionCount();


        const pendingLand =
            await registry.getLand(
                landId
            );


        expect(
            pendingLand.status
        ).to.equal(2); // PendingCorrection


        console.log(
            "Step 4: Correction requested  PASS"
        );


        // =================================================
        // STEP 6 — VERIFY AUDIT SNAPSHOT
        // =================================================

        let audit =
            await registry.getCorrectionAudit(
                correctionId
            );


        expect(
            audit[3]
        ).to.equal(
            originalArea
        );


        expect(
            audit[4]
        ).to.equal(
            originalLatitude
        );


        expect(
            audit[5]
        ).to.equal(
            originalLongitude
        );


        expect(
            audit[6]
        ).to.equal(
            originalDocument
        );


        expect(
            audit[7]
        ).to.equal(
            originalHash
        );


        expect(
            audit[8]
        ).to.equal(
            originalCheck
        );


        console.log(
            "Step 5: Old-state audit        PASS"
        );


        // =================================================
        // STEP 7 — 3-OF-5 CORRECTION APPROVAL
        // =================================================

        await registry
            .connect(official1)
            .approveCorrection(
                correctionId
            );


        await registry
            .connect(official2)
            .approveCorrection(
                correctionId
            );


        await registry
            .connect(official3)
            .approveCorrection(
                correctionId
            );


        // =================================================
        // STEP 8 — FINAL LAND STATE
        // =================================================

        land =
            await registry.getLand(
                landId
            );


        expect(
            land.status
        ).to.equal(0); // Active


        expect(
            land.area
        ).to.equal(
            "900 sq ft"
        );


        expect(
            land.latitude
        ).to.equal(
            28000500n
        );


        expect(
            land.longitude
        ).to.equal(
            77000500n
        );


        expect(
            land.documentHash
        ).to.equal(
            "sha256-e2e-corrected"
        );


        // Critical property:
        // Chameleon Hash remains unchanged.

        expect(
            land.chameleonHash
        ).to.equal(
            originalHash
        );


        console.log(
            "Step 6: Correction execution   PASS"
        );


        // =================================================
        // STEP 9 — FINAL AUDIT VERIFICATION
        // =================================================

        audit =
            await registry.getCorrectionAudit(
                correctionId
            );


        // OLD STATE

        expect(
            audit[3]
        ).to.equal(
            originalArea
        );


        expect(
            audit[4]
        ).to.equal(
            originalLatitude
        );


        expect(
            audit[5]
        ).to.equal(
            originalLongitude
        );


        expect(
            audit[6]
        ).to.equal(
            originalDocument
        );


        expect(
            audit[7]
        ).to.equal(
            originalHash
        );


        expect(
            audit[8]
        ).to.equal(
            originalCheck
        );


        // NEW STATE

        expect(
            audit[9]
        ).to.equal(
            "900 sq ft"
        );


        expect(
            audit[10]
        ).to.equal(
            28000500n
        );


        expect(
            audit[11]
        ).to.equal(
            77000500n
        );


        expect(
            audit[12]
        ).to.equal(
            "sha256-e2e-corrected"
        );


        expect(
            audit[13]
        ).to.equal(
            "166"
        );


        // APPROVAL / EXECUTION

        expect(
            audit[15]
        ).to.equal(3);


        expect(
            audit[16]
        ).to.equal(true);


        expect(
            audit[17]
        ).to.equal(false);


        expect(
            audit[18]
        ).to.be.gt(0);


        console.log(
            "Step 7: Complete audit trail   PASS"
        );


        // =================================================
        // FINAL RESULT
        // =================================================

        console.log(
            "\n========================================"
        );

        console.log(
            "END-TO-END EXPERIMENT PASSED"
        );

        console.log(
            "========================================"
        );

        console.log(
            "Land ID:",
            landId
        );

        console.log(
            "Correction ID:",
            correctionId.toString()
        );

        console.log(
            "Registration approvals: 3/5"
        );

        console.log(
            "Correction approvals: 3/5"
        );

        console.log(
            "Old Area:",
            originalArea
        );

        console.log(
            "New Area:",
            land.area
        );

        console.log(
            "Chameleon Hash Preserved:",
            land.chameleonHash === originalHash
        );

        console.log(
            "Audit Trail Preserved: true"
        );

        console.log(
            "Final Status: ACTIVE"
        );

        console.log(
            "========================================\n"
        );

    }
);
    // =====================================================
    // EXPERIMENT 8: CUMULATIVE CORRECTION DRIFT
    // =====================================================

    it(
        "should block excessive cumulative cadastral drift",
        async function () {

            // -------------------------------------------------
            // Create land
            // -------------------------------------------------

            const landId =
                await submitLand(
                    owner,
                    28000000,
                    77000000,
                    "BACCG-001"
                );


            // -------------------------------------------------
            // Activate land using 3-of-5 approval
            // -------------------------------------------------

            await registry
                .connect(official1)
                .approveLandRegistration(
                    landId
                );

            await registry
                .connect(official2)
                .approveLandRegistration(
                    landId
                );

            await registry
                .connect(official3)
                .approveLandRegistration(
                    landId
                );


            // -------------------------------------------------
            // Check trusted baseline
            // -------------------------------------------------

            const baseline =
                await registry.baselineArea(
                    landId
                );

            console.log(
                "\n========================================"
            );

            console.log(
                "EXPERIMENT 8: CUMULATIVE CORRECTION DRIFT"
            );

            console.log(
                "Trusted Baseline:",
                baseline.toString(),
                "sq ft"
            );


            expect(
                baseline
            ).to.equal(
                1000n
            );
            // -------------------------------------------------
// Set BACCG experimental threshold
// -------------------------------------------------

await registry
    .connect(admin)
    .setCumulativeDriftThreshold(10);

const threshold =
    await registry.cumulativeDriftThreshold();

console.log(
    "BACCG Threshold:",
    threshold.toString(),
    "%"
);

expect(
    threshold
).to.equal(
    10n
);


            // =================================================
            // CORRECTION 1
            // 1000 -> 950
            // Drift from baseline = 5%
            // =================================================

            const correction1 =
                await registry
                    .connect(owner)
                    .requestCorrection(

                        landId,

                        "950 sq ft",

                        28000000,

                        77000000,

                        "bacdg-document-1",

                        "Cumulative correction experiment 1",

                        "11"

                    );


            await correction1.wait();


            const correctionId1 =
                await registry.correctionCount();


            await registry
                .connect(official1)
                .approveCorrection(
                    correctionId1
                );

            await registry
                .connect(official2)
                .approveCorrection(
                    correctionId1
                );

            await registry
                .connect(official3)
                .approveCorrection(
                    correctionId1
                );


            let land =
                await registry.getLand(
                    landId
                );


            console.log(
                "Correction 1: 1000 -> 950"
            );

            console.log(
                "Result:",
                land.area
            );


            expect(
                land.area
            ).to.equal(
                "950 sq ft"
            );


            // =================================================
            // CORRECTION 2
            // 950 -> 900
            //
            // IMPORTANT:
            // BACCG compares with original baseline:
            //
            // 1000 -> 900 = 10%
            //
            // 10% <= threshold
            // =================================================

            const correction2 =
                await registry
                    .connect(owner)
                    .requestCorrection(

                        landId,

                        "900 sq ft",

                        28000000,

                        77000000,

                        "bacdg-document-2",

                        "Cumulative correction experiment 2",

                        "12"

                    );


            await correction2.wait();


            const correctionId2 =
                await registry.correctionCount();


            await registry
                .connect(official1)
                .approveCorrection(
                    correctionId2
                );

            await registry
                .connect(official2)
                .approveCorrection(
                    correctionId2
                );

            await registry
                .connect(official3)
                .approveCorrection(
                    correctionId2
                );


            land =
                await registry.getLand(
                    landId
                );


            console.log(
                "Correction 2: 950 -> 900"
            );

            console.log(
                "Result:",
                land.area
            );


            expect(
                land.area
            ).to.equal(
                "900 sq ft"
            );


            // =================================================
            // CORRECTION 3
            // 900 -> 850
            //
            // Original baseline = 1000
            // Proposed area    = 850
            //
            // Drift:
            //
            // (1000 - 850) / 1000 * 100
            // = 15%
            //
            // Threshold = 10%
            //
            // Therefore BACCG MUST BLOCK execution.
            // =================================================

            const correction3 =
                await registry
                    .connect(owner)
                    .requestCorrection(

                        landId,

                        "850 sq ft",

                        28000000,

                        77000000,

                        "bacdg-document-3",

                        "Cumulative correction experiment 3",

                        "13"

                    );


            await correction3.wait();


            const correctionId3 =
                await registry.correctionCount();


            await registry
                .connect(official1)
                .approveCorrection(
                    correctionId3
                );

            await registry
                .connect(official2)
                .approveCorrection(
                    correctionId3
                );


            /*
             * Third approval reaches the 3-of-5 threshold.
             *
             * _finalizeCorrection() then invokes BACCG.
             *
             * BACCG should revert because:
             *
             * baseline = 1000
             * proposed = 850
             * drift = 15%
             * threshold = 10%
             */

            await expect(
                registry
                    .connect(official3)
                    .approveCorrection(
                        correctionId3
                    )
            ).to.be.revertedWith(
                "Cumulative drift threshold exceeded"
            );


            // -------------------------------------------------
            // Verify previous safe state remains unchanged
            // -------------------------------------------------

            land =
                await registry.getLand(
                    landId
                );


            console.log(
                "Correction 3: 900 -> 850"
            );

            console.log(
                "Cumulative Drift: 15%"
            );

            console.log(
                "Configured Threshold: 10%"
            );

            console.log(
                "Result: BLOCKED"
            );

            console.log(
                "Final Land Area:",
                land.area
            );

            console.log(
                "========================================"
            );


            expect(
                land.area
            ).to.equal(
                "900 sq ft"
            );


            /*
             * Baseline must remain unchanged.
             */

            const finalBaseline =
                await registry.baselineArea(
                    landId
                );


            expect(
                finalBaseline
            ).to.equal(
                1000n
            );

        }
    );

});