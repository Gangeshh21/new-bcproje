const express = require("express");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const router = express.Router();


// =====================================================
// UPLOAD DIRECTORY
// =====================================================

const uploadDirectory =
    path.join(
        __dirname,
        "../../uploads"
    );


if (!fs.existsSync(uploadDirectory)) {

    fs.mkdirSync(
        uploadDirectory,
        {
            recursive: true
        }
    );

}


// =====================================================
// MULTER STORAGE
// =====================================================

const storage =
    multer.diskStorage({

        destination: function (
            req,
            file,
            cb
        ) {

            cb(
                null,
                uploadDirectory
            );

        },


        filename: function (
            req,
            file,
            cb
        ) {

            const timestamp =
                Date.now();

            const random =
                crypto
                    .randomBytes(8)
                    .toString("hex");


            const extension =
                path.extname(
                    file.originalname
                );


            const filename =
                `${timestamp}-${random}${extension}`;


            cb(
                null,
                filename
            );

        }

    });


// =====================================================
// FILE FILTER
// =====================================================

function fileFilter(
    req,
    file,
    cb
) {

    const allowedTypes = [

        "application/pdf",

        "image/png",

        "image/jpeg",

        "image/jpg"

    ];


    if (
        allowedTypes.includes(
            file.mimetype
        )
    ) {

        cb(
            null,
            true
        );

    }
    else {

        cb(
            new Error(
                "Only PDF, PNG and JPEG files are allowed"
            )
        );

    }

}


// =====================================================
// MULTER CONFIGURATION
// =====================================================

const upload =
    multer({

        storage,

        fileFilter,

        limits: {

            fileSize:
                10 * 1024 * 1024

        }

    });


// =====================================================
// SHA-256 FILE HASH
// =====================================================

function calculateSHA256(
    filePath
) {

    return new Promise(
        (
            resolve,
            reject
        ) => {

            const hash =
                crypto.createHash(
                    "sha256"
                );


            const stream =
                fs.createReadStream(
                    filePath
                );


            stream.on(
                "data",
                data => {

                    hash.update(
                        data
                    );

                }
            );


            stream.on(
                "end",
                () => {

                    resolve(
                        hash.digest(
                            "hex"
                        )
                    );

                }
            );


            stream.on(
                "error",
                reject
            );

        }
    );

}


// =====================================================
// POST /upload
// =====================================================

router.post(
    "/upload",
    upload.single("document"),

    async function (
        req,
        res
    ) {

        try {

            // ---------------------------------------------
            // Check file
            // ---------------------------------------------

            if (!req.file) {

                return res
                    .status(400)
                    .json({

                        success: false,

                        error:
                            "No document uploaded"

                    });

            }


            // ---------------------------------------------
            // Calculate SHA-256
            // ---------------------------------------------

            const documentHash =
                await calculateSHA256(
                    req.file.path
                );


            console.log(
                "================================"
            );

            console.log(
                "Document Uploaded"
            );

            console.log(
                "Original Name:",
                req.file.originalname
            );

            console.log(
                "Stored Name:",
                req.file.filename
            );

            console.log(
                "Size:",
                req.file.size
            );

            console.log(
                "SHA-256:",
                documentHash
            );

            console.log(
                "================================"
            );


            // ---------------------------------------------
            // Response
            // ---------------------------------------------

            return res.json({

                success: true,

                message:
                    "Document uploaded successfully",

                file: {

                    originalName:
                        req.file.originalname,

                    filename:
                        req.file.filename,

                    size:
                        req.file.size,

                    mimetype:
                        req.file.mimetype,

                    path:
                        `/uploads/${req.file.filename}`

                },

                documentHash

            });

        }
        catch (err) {

            console.error(
                "Document upload error:",
                err
            );


            // ---------------------------------------------
            // Remove uploaded file if hashing fails
            // ---------------------------------------------

            if (
                req.file &&
                req.file.path &&
                fs.existsSync(
                    req.file.path
                )
            ) {

                fs.unlinkSync(
                    req.file.path
                );

            }


            return res
                .status(500)
                .json({

                    success: false,

                    error:
                        err.message

                });

        }

    }
);


// =====================================================
// MULTER / ROUTE ERROR HANDLER
// =====================================================

router.use(
    function (
        err,
        req,
        res,
        next
    ) {

        console.error(
            "Upload middleware error:",
            err
        );


        if (
            err instanceof multer.MulterError
        ) {

            if (
                err.code ===
                "LIMIT_FILE_SIZE"
            ) {

                return res
                    .status(400)
                    .json({

                        success: false,

                        error:
                            "File too large. Maximum size is 10 MB."

                    });

            }


            return res
                .status(400)
                .json({

                    success: false,

                    error:
                        err.message

                });

        }


        return res
            .status(400)
            .json({

                success: false,

                error:
                    err.message

            });

    }
);


module.exports = router;
