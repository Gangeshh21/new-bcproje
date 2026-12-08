const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const {
    generateChameleonHash,
    generateCorrectionHash
} = require("../crypto/chameleonHash");

const documentRoutes =
    require("./routes/documents");

const app =
    express();


// =====================================================
// MIDDLEWARE
// =====================================================

app.use(
    cors()
);

app.use(
    express.json()
);

app.use(
    express.urlencoded({
        extended: true
    })
);


// =====================================================
// LOCAL UPLOAD STORAGE
// =====================================================

app.use(
    "/uploads",
    express.static(
        path.join(
            __dirname,
            "../uploads"
        )
    )
);


// =====================================================
// DOCUMENT UPLOAD ROUTES
// =====================================================

app.use(
    "/api/documents",
    documentRoutes
);


// =====================================================
// PERSISTENT CHAMELEON HASH STORAGE
// =====================================================
//
// Land ID -> original m, r and hash
//
// Stored in:
// server/data/landHashes.json
//
// This survives backend restarts.
// =====================================================

const HASH_DATA_FILE =
    path.join(
        __dirname,
        "data",
        "landHashes.json"
    );


// =====================================================
// ENSURE STORAGE DIRECTORY EXISTS
// =====================================================

const hashDataDirectory =
    path.dirname(
        HASH_DATA_FILE
    );

if (
    !fs.existsSync(
        hashDataDirectory
    )
) {

    fs.mkdirSync(
        hashDataDirectory,
        {
            recursive: true
        }
    );

}


// =====================================================
// ENSURE JSON FILE EXISTS
// =====================================================

if (
    !fs.existsSync(
        HASH_DATA_FILE
    )
) {

    fs.writeFileSync(
        HASH_DATA_FILE,
        "{}",
        "utf8"
    );

}


// =====================================================
// LOAD HASH DATA
// =====================================================

function loadLandHashData() {

    try {

        const raw =
            fs.readFileSync(
                HASH_DATA_FILE,
                "utf8"
            );


        if (
            !raw.trim()
        ) {

            return {};

        }


        const parsed =
            JSON.parse(
                raw
            );


        if (
            typeof parsed !==
            "object" ||
            parsed === null ||
            Array.isArray(parsed)
        ) {

            console.error(
                "Invalid landHashes.json format. Resetting storage."
            );

            return {};

        }


        return parsed;

    }
    catch (error) {

        console.error(
            "Failed to load land hash data:",
            error
        );

        return {};

    }

}


// =====================================================
// SAVE HASH DATA
// =====================================================

function saveLandHashData(
    data
) {

    const temporaryFile =
        HASH_DATA_FILE +
        ".tmp";


    fs.writeFileSync(

        temporaryFile,

        JSON.stringify(
            data,
            null,
            2
        ),

        "utf8"

    );


    fs.renameSync(
        temporaryFile,
        HASH_DATA_FILE
    );

}


// =====================================================
// LOAD DATA WHEN SERVER STARTS
// =====================================================

const landHashData =
    loadLandHashData();


console.log(
    "Loaded persistent Chameleon hash records:",
    Object.keys(
        landHashData
    ).length
);


// =====================================================
// HEALTH CHECK
// =====================================================

app.get(
    "/",
    (req, res) => {

        res.json({

            success: true,

            message:
                "GeoChain-Redact Backend Running",

            service:
                "Document Upload + SHA-256 + Chameleon Hash",

            endpoints: {

                upload:
                    "POST /api/documents/upload",

                generateHash:
                    "POST /generateHash",

                saveLandHash:
                    "POST /saveLandHash",

                generateCorrectionHash:
                    "POST /generateCorrectionHash",

                debugLand:
                    "GET /debugLand/:landId"

            }

        });

    }
);


// =====================================================
// GENERATE ORIGINAL CHAMELEON HASH
// =====================================================
//
// Called before blockchain registration.
//
// At this stage Land ID does not exist yet.
//
// IMPORTANT:
// m and r are returned to frontend.
// After blockchain creates Land ID,
// frontend calls /saveLandHash.
// =====================================================

app.post(
    "/generateHash",
    async (req, res) => {

        try {

            const result =
                await generateChameleonHash(
                    req.body
                );


            console.log(
                "========================================"
            );

            console.log(
                "GENERATED ORIGINAL CHAMELEON DATA"
            );

            console.log(
                "Hash:",
                result.hash
            );

            console.log(
                "m:",
                result.m
            );

            console.log(
                "r:",
                result.r
            );

            console.log(
                "========================================"
            );


            res.json({

                success: true,

                hash:
                    result.hash,

                checkValue:
                    result.checkValue,

                m:
                    result.m,

                r:
                    result.r

            });

        }
        catch (err) {

            console.error(
                "Chameleon hash generation failed:",
                err
            );


            res
                .status(500)
                .json({

                    success: false,

                    error:
                        err.message ||
                        "Chameleon hash generation failed"

                });

        }

    }
);


// =====================================================
// SAVE ORIGINAL LAND HASH DATA
// =====================================================
//
// Called after blockchain registration when
// Land ID is known.
//
// Data is written permanently to JSON.
// =====================================================

app.post(
    "/saveLandHash",
    (req, res) => {

        try {

            const {
                landId,
                m,
                r,
                hash
            } =
                req.body;


            // -------------------------------------------------
            // VALIDATION
            // -------------------------------------------------

            if (
                landId === undefined ||
                landId === null ||
                m === undefined ||
                m === null ||
                r === undefined ||
                r === null ||
                !hash
            ) {

                return res
                    .status(400)
                    .json({

                        success: false,

                        error:
                            "Missing land hash data"

                    });

            }


            const normalizedLandId =
                String(
                    landId
                );


            const record = {

                m:
                    String(m),

                r:
                    String(r),

                hash:
                    String(hash)

            };


            // -------------------------------------------------
            // SAVE IN MEMORY OBJECT
            // -------------------------------------------------

            landHashData[
                normalizedLandId
            ] =
                record;


            // -------------------------------------------------
            // SAVE TO DISK
            // -------------------------------------------------

            saveLandHashData(
                landHashData
            );


            console.log(
                "========================================"
            );

            console.log(
                "SAVED ORIGINAL CHAMELEON DATA"
            );

            console.log(
                "Land ID:",
                normalizedLandId
            );

            console.log(
                "m:",
                record.m
            );

            console.log(
                "r:",
                record.r
            );

            console.log(
                "Hash:",
                record.hash
            );

            console.log(
                "Storage:",
                HASH_DATA_FILE
            );

            console.log(
                "========================================"
            );


            res.json({

                success: true,

                landId:
                    normalizedLandId,

                persisted: true

            });

        }
        catch (err) {

            console.error(
                "Save land hash failed:",
                err
            );


            res
                .status(500)
                .json({

                    success: false,

                    error:
                        err.message ||
                        "Failed to save land hash"

                });

        }

    }
);


// =====================================================
// GENERATE CORRECTION CHAMELEON HASH
// =====================================================
//
// The original m/r/hash must already exist
// for the Land ID.
//
// IMPORTANT:
// Data is loaded from persistent JSON-backed object.
// =====================================================

app.post(
    "/generateCorrectionHash",
    async (req, res) => {

        try {

            const {
                landId,
                survey,
                area,
                location,
                latitude,
                longitude,
                document
            } =
                req.body;


            // -------------------------------------------------
            // VALIDATE LAND ID
            // -------------------------------------------------

            if (
                landId === undefined ||
                landId === null ||
                String(landId).trim() === ""
            ) {

                return res
                    .status(400)
                    .json({

                        success: false,

                        error:
                            "Land ID is required"

                    });

            }


            const normalizedLandId =
                String(
                    landId
                );


            // -------------------------------------------------
            // FIND ORIGINAL HASH DATA
            // -------------------------------------------------

            const original =
                landHashData[
                    normalizedLandId
                ];


            if (
                !original
            ) {

                return res
                    .status(404)
                    .json({

                        success: false,

                        error:
                            "Original Chameleon Hash data not found for this Land ID. Make sure the original registration hash was saved."

                    });

            }


            // -------------------------------------------------
            // VALIDATE ORIGINAL DATA
            // -------------------------------------------------

            if (
                original.m === undefined ||
                original.r === undefined ||
                !original.hash
            ) {

                return res
                    .status(500)
                    .json({

                        success: false,

                        error:
                            "Stored Chameleon Hash data is incomplete."

                    });

            }


            console.log(
                "========================================"
            );

            console.log(
                "GENERATING CORRECTION CHAMELEON HASH"
            );

            console.log(
                "Land ID:",
                normalizedLandId
            );

            console.log(
                "Original m:",
                original.m
            );

            console.log(
                "Original r:",
                original.r
            );

            console.log(
                "Original Hash:",
                original.hash
            );


            // -------------------------------------------------
            // GENERATE COLLISION
            // -------------------------------------------------

            const result =
                await generateCorrectionHash(

                    original.m,

                    original.r,

                    {

                        survey,

                        area,

                        location,

                        latitude,

                        longitude,

                        document

                    }

                );


            // -------------------------------------------------
            // VERIFY SAME CHAMELEON HASH
            // -------------------------------------------------

            const sameHash =
                String(
                    original.hash
                ).toLowerCase() ===
                String(
                    result.hash
                ).toLowerCase();


            console.log(
                "New Hash:",
                result.hash
            );

            console.log(
                "New Check Value:",
                result.checkValue
            );

            console.log(
                "Same Hash:",
                sameHash
            );

            console.log(
                "========================================"
            );


            if (
                !sameHash
            ) {

                return res
                    .status(500)
                    .json({

                        success: false,

                        error:
                            "Chameleon collision failed: old and new hashes are different."

                    });

            }


            // -------------------------------------------------
            // SUCCESS
            // -------------------------------------------------

            res.json({

                success: true,

                hash:
                    result.hash,

                checkValue:
                    result.checkValue,

                sameHash: true

            });

        }
        catch (err) {

            console.error(
                "Correction hash generation failed:",
                err
            );


            res
                .status(500)
                .json({

                    success: false,

                    error:
                        err.message ||
                        "Correction hash generation failed"

                });

        }

    }
);


// =====================================================
// DEBUG LAND HASH
// =====================================================
//
// Useful for testing persistence.
//
// GET:
// /debugLand/3
// =====================================================

app.get(
    "/debugLand/:landId",
    (req, res) => {

        try {

            const landId =
                String(
                    req.params.landId
                );


            const data =
                landHashData[
                    landId
                ];


            if (
                !data
            ) {

                return res
                    .status(404)
                    .json({

                        success: false,

                        error:
                            "No Chameleon data found"

                    });

            }


            res.json({

                success: true,

                landId,

                data

            });

        }
        catch (err) {

            console.error(
                "Debug land hash failed:",
                err
            );


            res
                .status(500)
                .json({

                    success: false,

                    error:
                        err.message ||
                        "Debug failed"

                });

        }

    }
);


// =====================================================
// DEBUG ALL STORED HASHES
// =====================================================
//
// GET:
// /debugHashes
//
// Useful during development only.
// =====================================================

app.get(
    "/debugHashes",
    (req, res) => {

        res.json({

            success: true,

            count:
                Object.keys(
                    landHashData
                ).length,

            data:
                landHashData

        });

    }
);


// =====================================================
// 404
// =====================================================

app.use(
    (req, res) => {

        res
            .status(404)
            .json({

                success: false,

                error:
                    "API endpoint not found"

            });

    }
);


// =====================================================
// GLOBAL ERROR HANDLER
// =====================================================

app.use(
    (
        err,
        req,
        res,
        next
    ) => {

        console.error(
            "Server error:",
            err
        );


        res
            .status(
                err.status || 500
            )
            .json({

                success: false,

                error:
                    err.message ||
                    "Internal server error"

            });

    }
);


// =====================================================
// START SERVER
// =====================================================

const PORT =
    process.env.PORT || 5001;


app.listen(
    PORT,
    () => {

        console.log(
            "========================================"
        );

        console.log(
            "GeoChain-Redact Backend Running"
        );

        console.log(
            `http://localhost:${PORT}`
        );

        console.log(
            "Persistent Hash Storage:",
            HASH_DATA_FILE
        );

        console.log(
            "========================================"
        );

    }
);