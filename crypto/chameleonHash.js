const crypto = require("crypto");

// =====================================================
// GeoChain-Redact
// Chameleon Hash Prototype
//
// H(m,r) = g^(m + x*r) mod p
//
// y = g^x mod p
//
// Since y is public:
//
// H(m,r) = g^m * y^r mod p
//
// For correction:
//
// r' = r + (m - m') / x mod q
//
// Therefore:
//
// m + x*r = m' + x*r' (mod q)
//
// and:
//
// H(m,r) = H(m',r')
// =====================================================


// =====================================================
// DEMO SAFE-PRIME GROUP
// =====================================================
//
// p = 467
// q = 233
//
// p = 2q + 1
//
// 233 is prime.
// 467 is prime.
//
// g = 3 has order 233 in this group.
//
// IMPORTANT:
// These small parameters are ONLY for the final-year
// prototype/demo. They are NOT production cryptographic
// parameters.
//
// In a production system use a standardized large
// prime-order group.
// =====================================================

const P = 467n;
const Q = 233n;
const G = 3n;


// =====================================================
// RANDOM TRAPDOOR
// =====================================================

const SECRET_X =
    BigInt(
        process.env.CHAMELEON_SECRET_X || "133"
    );

if (
    SECRET_X <= 0n ||
    SECRET_X >= Q
) {
    throw new Error(
        "CHAMELEON_SECRET_X must be between 1 and Q-1"
    );
}


// =====================================================
// PUBLIC KEY
// =====================================================
//
// y = g^x mod p
// =====================================================

const PUBLIC_Y =
    modPow(
        G,
        SECRET_X,
        P
    );


// =====================================================
// MOD
// =====================================================

function mod(
    value,
    modulus
) {

    const result =
        value % modulus;

    return result >= 0n
        ? result
        : result + modulus;

}


// =====================================================
// MODULAR POWER
// =====================================================

function modPow(
    base,
    exponent,
    modulus
) {

    let result = 1n;

    base =
        mod(
            base,
            modulus
        );


    while (
        exponent > 0n
    ) {

        if (
            exponent & 1n
        ) {

            result =
                mod(
                    result * base,
                    modulus
                );

        }


        base =
            mod(
                base * base,
                modulus
            );


        exponent >>= 1n;

    }


    return result;

}


// =====================================================
// EXTENDED GCD
// =====================================================

function extendedGCD(
    a,
    b
) {

    let oldR = a;
    let r = b;

    let oldS = 1n;
    let s = 0n;


    while (
        r !== 0n
    ) {

        const q =
            oldR / r;


        [
            oldR,
            r
        ] = [

            r,

            oldR -
            q * r

        ];


        [
            oldS,
            s
        ] = [

            s,

            oldS -
            q * s

        ];

    }


    return {

        gcd:
            oldR,

        x:
            oldS

    };

}


// =====================================================
// MODULAR INVERSE
// =====================================================

function modInverse(
    value,
    modulus
) {

    const {

        gcd,
        x

    } =
        extendedGCD(
            mod(value, modulus),
            modulus
        );


    if (
        gcd !== 1n
    ) {

        throw new Error(
            "Modular inverse does not exist"
        );

    }


    return mod(
        x,
        modulus
    );

}


// =====================================================
// SHA-256 → SCALAR
// =====================================================

function hashToScalar(
    message
) {

    const digest =
        crypto
            .createHash("sha256")
            .update(
                String(message),
                "utf8"
            )
            .digest("hex");


    return mod(
        BigInt(
            "0x" + digest
        ),
        Q
    );

}


// =====================================================
// BUILD MESSAGE
// =====================================================

function buildMessage(data) {

    return [

        data.survey || "",

        data.area || "",

        data.latitude !== undefined
            ? String(data.latitude)
            : "",

        data.longitude !== undefined
            ? String(data.longitude)
            : "",

        data.location || "",

        data.document || ""

    ].join("|");

}
// =====================================================
// RANDOM R
// =====================================================

function randomScalar() {

    return 1n +
        BigInt(
            crypto.randomInt(
                Number(Q - 1n)
            )
        );

}


// =====================================================
// CALCULATE CHAMELEON HASH
// =====================================================

function calculateHash(
    m,
    r
) {

    return modPow(

        G,

        mod(
            m +
            SECRET_X * r,

            Q
        ),

        P

    );

}


// =====================================================
// GENERATE ORIGINAL HASH
// =====================================================

async function generateChameleonHash(
    data
) {

    const message =
        buildMessage(
            data
        );


    const m =
        hashToScalar(
            message
        );


    const r =
        randomScalar();


    const hash =
        calculateHash(
            m,
            r
        );


    return {

        hash:
            "0x" +
            hash
                .toString(16)
                .padStart(64, "0"),

        checkValue:
            r.toString(),

        m:
            m.toString(),

        r:
            r.toString()

    };

}


// =====================================================
// GENERATE CORRECTION COLLISION
// =====================================================

async function generateCorrectionHash(
    originalM,
    originalR,
    newData
) {

    const newMessage =
        buildMessage(
            newData
        );


    const oldM =
        mod(
            BigInt(originalM),
            Q
        );


    const oldR =
        mod(
            BigInt(originalR),
            Q
        );


    const newM =
        hashToScalar(
            newMessage
        );


    // x^-1 mod q

    const xInverse =
        modInverse(
            SECRET_X,
            Q
        );


    // r' =
    // r + (m - m') / x

    const newR =
        mod(

            oldR +

            mod(
                oldM - newM,
                Q
            ) *

            xInverse,

            Q

        );


    const oldHash =
        calculateHash(
            oldM,
            oldR
        );


    const newHash =
        calculateHash(
            newM,
            newR
        );


    const sameHash =
        oldHash ===
        newHash;


    if (
        !sameHash
    ) {

        throw new Error(
            "Chameleon collision verification failed"
        );

    }


    return {

        hash:
            "0x" +
            newHash
                .toString(16)
                .padStart(64, "0"),

        checkValue:
            newR.toString(),

        m:
            newM.toString(),

        r:
            newR.toString(),

        sameHash

    };

}


// =====================================================
// VERIFY COLLISION
// =====================================================

function verifyCollision(
    oldData,
    oldR,
    newData,
    newR
) {

    const oldMessage =
        buildMessage(
            oldData
        );


    const newMessage =
        buildMessage(
            newData
        );


    const oldM =
        hashToScalar(
            oldMessage
        );


    const newM =
        hashToScalar(
            newMessage
        );


    const oldHash =
        calculateHash(
            oldM,
            BigInt(oldR)
        );


    const newHash =
        calculateHash(
            newM,
            BigInt(newR)
        );


    return (
        oldHash ===
        newHash
    );

}


// =====================================================
// PUBLIC PARAMETERS
// =====================================================

function getPublicParameters() {

    return {

        p:
            P.toString(),

        q:
            Q.toString(),

        g:
            G.toString(),

        y:
            PUBLIC_Y.toString()

    };

}


// =====================================================
// EXPORT
// =====================================================

module.exports = {

    generateChameleonHash,

    generateCorrectionHash,

    verifyCollision,

    getPublicParameters,

    buildMessage,

    hashToScalar

};