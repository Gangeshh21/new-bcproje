/**
 * Krawczyk–Rabin Chameleon Hash
 * ------------------------------
 * Discrete-log based chameleon (trapdoor) hash function, as introduced by
 * Krawczyk & Rabin in "Chameleon Signatures" (NDSS 2000).
 *
 * Public parameters: a safe prime p = 2q + 1 (q prime), a generator g of the
 * order-q subgroup of Z_p^*, and a public key y = g^x mod p, where x is a
 * secret trapdoor known only to the hash owner.
 *
 * Hash:    CH(m, r) = g^m * y^r mod p            (m, r in Z_q)
 *
 * Because y = g^x, this equals g^(m + x*r) mod p. Anyone who knows x can,
 * given an old (m, r) pair and a desired NEW message m', compute a matching
 * r' such that:
 *
 *      m + x*r  ==  m' + x*r'   (mod q)
 *
 * which gives the *same* hash output for a completely different message —
 * this is the "redaction" (collision-finding) operation. Without x, finding
 * such a collision is as hard as computing discrete logs mod p.
 *
 * NOTE ON PARAMETER SIZE: this file generates real safe primes and does
 * real modular arithmetic with BigInt, so the math is genuine. The bit
 * size is kept moderate (default 512-bit p) purely so the demo runs in a
 * few seconds in plain JS; for production use you would want >= 3072-bit p
 * (matching modern discrete-log security recommendations) and parameters
 * generated/vetted offline.
 */

'use strict';

const crypto = require('crypto');

// ------------------------------------------------------------------
// Modular exponentiation: base^exp mod m, all BigInt, exp >= 0
// ------------------------------------------------------------------
function modExp(base, exp, mod) {
  if (mod === 1n) return 0n;
  base = ((base % mod) + mod) % mod;
  let result = 1n;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * base) % mod;
    e >>= 1n;
    base = (base * base) % mod;
  }
  return result;
}

// ------------------------------------------------------------------
// Extended Euclidean algorithm: returns [g, x, y] such that a*x + b*y = g
// ------------------------------------------------------------------
function egcd(a, b) {
  if (b === 0n) return [a, 1n, 0n];
  const [g, x1, y1] = egcd(b, a % b);
  return [g, y1, x1 - (a / b) * y1];
}

// ------------------------------------------------------------------
// Modular inverse of a mod m (m need not be prime, but gcd(a,m) must be 1)
// ------------------------------------------------------------------
function modInverse(a, m) {
  a = ((a % m) + m) % m;
  const [g, x] = egcd(a, m);
  if (g !== 1n) {
    throw new Error(`modInverse does not exist for ${a} mod ${m}`);
  }
  return ((x % m) + m) % m;
}

// Helper: reduce a possibly-negative BigInt into [0, m)
function mod(a, m) {
  return ((a % m) + m) % m;
}

// ------------------------------------------------------------------
// Cryptographically random BigInt with exactly `bits` bits (top bit set),
// forced odd (useful for prime candidates).
// ------------------------------------------------------------------
function randomOddBigInt(bits) {
  const bytes = Math.ceil(bits / 8);
  const buf = crypto.randomBytes(bytes);
  buf[0] |= 0x80; // ensure top bit set -> correct bit length
  buf[bytes - 1] |= 0x01; // ensure odd
  // mask off any excess high bits if bits isn't a multiple of 8
  const excess = bytes * 8 - bits;
  if (excess > 0) {
    buf[0] &= 0xff >> excess;
    buf[0] |= 0x80 >> excess; // re-set the intended top bit
  }
  let hex = buf.toString('hex');
  return BigInt('0x' + hex);
}

// Small primes for fast trial-division pre-filtering before Miller-Rabin
const SMALL_PRIMES = (() => {
  const limit = 1000;
  const sieve = new Array(limit + 1).fill(true);
  sieve[0] = sieve[1] = false;
  for (let i = 2; i * i <= limit; i++) {
    if (sieve[i]) for (let j = i * i; j <= limit; j += i) sieve[j] = false;
  }
  const primes = [];
  for (let i = 2; i <= limit; i++) if (sieve[i]) primes.push(BigInt(i));
  return primes;
})();

// ------------------------------------------------------------------
// Miller-Rabin probabilistic primality test
// ------------------------------------------------------------------
function isProbablePrime(n, rounds = 24) {
  if (n < 2n) return false;
  for (const sp of SMALL_PRIMES) {
    if (n === sp) return true;
    if (n % sp === 0n) return false;
  }

  // write n-1 = 2^s * d with d odd
  let d = n - 1n;
  let s = 0n;
  while (d % 2n === 0n) {
    d /= 2n;
    s += 1n;
  }

  witnessLoop: for (let i = 0; i < rounds; i++) {
    // random base in [2, n-2]
    let a;
    do {
      a = randomOddBigInt(n.toString(2).length) % (n - 3n);
      a += 2n;
    } while (a < 2n || a >= n - 1n);

    let x = modExp(a, d, n);
    if (x === 1n || x === n - 1n) continue;

    for (let r = 0n; r < s - 1n; r++) {
      x = (x * x) % n;
      if (x === n - 1n) continue witnessLoop;
    }
    return false; // composite
  }
  return true; // probably prime
}

// ------------------------------------------------------------------
// Generate a safe prime p = 2q + 1 where both p and q are prime.
// Returns { p, q }.
// ------------------------------------------------------------------
function generateSafePrime(bits) {
  while (true) {
    // candidate for q has (bits - 1) bits, so p = 2q+1 has `bits` bits
    let q = randomOddBigInt(bits - 1);
    if (!isProbablePrime(q, 20)) continue;
    const p = 2n * q + 1n;
    if (isProbablePrime(p, 20)) {
      return { p, q };
    }
  }
}

// ------------------------------------------------------------------
// Find a generator g of the order-q subgroup of Z_p^* (the quadratic
// residues), given safe prime p = 2q + 1.
// ------------------------------------------------------------------
function findGenerator(p, q) {
  while (true) {
    const h = 2n + (randomOddBigInt(p.toString(2).length) % (p - 3n));
    const g = modExp(h, 2n, p); // squaring maps into the order-{1,q} subgroup
    if (g !== 1n) return g; // g has order q since q is prime and g != 1
  }
}

// ------------------------------------------------------------------
// setup(bits): generate chameleon hash public/secret key pair
// ------------------------------------------------------------------
function setup(bits = 512) {
  const { p, q } = generateSafePrime(bits);
  const g = findGenerator(p, q);
  const x = 1n + (randomOddBigInt(q.toString(2).length) % (q - 1n)); // trapdoor, x in [1, q-1]
  const y = modExp(g, x, p); // public key

  return {
    publicKey: { p, q, g, y },
    secretKey: { x },
  };
}

// ------------------------------------------------------------------
// hash(publicKey, m, r): CH(m, r) = g^m * y^r mod p
// m and r are arbitrary BigInts; they get reduced mod q internally.
// ------------------------------------------------------------------
function hash(publicKey, m, r) {
  const { p, q, g, y } = publicKey;
  const mm = mod(m, q);
  const rr = mod(r, q);
  const left = modExp(g, mm, p);
  const right = modExp(y, rr, p);
  return (left * right) % p;
}

// ------------------------------------------------------------------
// redact(publicKey, secretKey, m, r, mNew):
// Given the trapdoor x and an existing valid pair (m, r), compute rNew such
// that hash(mNew, rNew) === hash(m, r). This is the "chameleon" collision.
// ------------------------------------------------------------------
function redact(publicKey, secretKey, m, r, mNew) {
  const { q } = publicKey;
  const { x } = secretKey;

  const mm = mod(m, q);
  const rr = mod(r, q);
  const mNewMod = mod(mNew, q);

  const xInv = modInverse(x, q);
  // r' = (m - m') * x^{-1} + r   (mod q)
  const rNew = mod((mod(mm - mNewMod, q) * xInv + rr), q);

  return rNew;
}

// ------------------------------------------------------------------
// verify(publicKey, m, r, digest): recompute and compare
// ------------------------------------------------------------------
function verify(publicKey, m, r, digest) {
  return hash(publicKey, m, r) === digest;
}

// ------------------------------------------------------------------
// Convenience: deterministically map an arbitrary string message to a
// BigInt mod q, via SHA-256. Lets the demo use human-readable messages
// while the underlying algebra still works over Z_q.
// ------------------------------------------------------------------
function messageToInt(str, q) {
  const digest = crypto.createHash('sha256').update(str, 'utf8').digest('hex');
  return BigInt('0x' + digest) % q;
}

// ------------------------------------------------------------------
// Demo
// ------------------------------------------------------------------
function demo() {
  console.log('== Krawczyk–Rabin Chameleon Hash demo ==\n');

  console.log('Generating safe-prime parameters (this may take a moment)...');
  const t0 = Date.now();
  const { publicKey, secretKey } = setup(512);
  console.log(`Setup done in ${Date.now() - t0} ms\n`);

  console.log('Public key:');
  console.log('  p =', publicKey.p.toString());
  console.log('  q =', publicKey.q.toString());
  console.log('  g =', publicKey.g.toString());
  console.log('  y =', publicKey.y.toString());
  console.log('Secret trapdoor x is known only to the document holder.\n');

  // --- Original document ---
  const originalMessage = 'Invoice: Pay Alice $100 for consulting services.';
  const m1 = messageToInt(originalMessage, publicKey.q);
  const r1 = randomOddBigInt(publicKey.q.toString(2).length) % publicKey.q; // random "salt"

  const h1 = hash(publicKey, m1, r1);

  console.log('Original message:', JSON.stringify(originalMessage));
  console.log('r (random salt)  =', r1.toString());
  console.log('Chameleon hash   =', h1.toString());
  console.log('verify(m1, r1, h1) =', verify(publicKey, m1, r1, h1), '\n');

  // --- Redact: swap in a different message, using the trapdoor ---
  const redactedMessage = 'Invoice: Pay Alice $100000 for consulting services.';
  const m2 = messageToInt(redactedMessage, publicKey.q);

  const r2 = redact(publicKey, secretKey, m1, r1, m2);
  const h2 = hash(publicKey, m2, r2);

  console.log('Redacted message:', JSON.stringify(redactedMessage));
  console.log('r\' (new salt)    =', r2.toString());
  console.log('Chameleon hash   =', h2.toString());
  console.log('verify(m2, r2, h2) =', verify(publicKey, m2, r2, h2), '\n');

  console.log('Hash before redaction :', h1.toString());
  console.log('Hash after  redaction :', h2.toString());
  console.log('IDENTICAL?', h1 === h2 ? 'YES ✔ — collision found via trapdoor' : 'NO ✘ — something is wrong');

  // Sanity: without the trapdoor you cannot find such a collision; also
  // confirm original (m1, r1) still verifies fine and a WRONG message fails.
  const bogusMessage = 'Invoice: Pay Alice $1 for consulting services.';
  const mBogus = messageToInt(bogusMessage, publicKey.q);
  console.log(
    '\nverify(bogusMessage, r1, h1) [should be false] =',
    verify(publicKey, mBogus, r1, h1)
  );
}

// Run the demo only when this file is executed directly (not when required
// as a module).
if (require.main === module) {
  demo();
}
async function generateChameleonHash(record) {

    const { publicKey } = setup(512);

    const message =
        record.survey +
        record.area +
        record.location +
        record.document;

    const m = messageToInt(
        message,
        publicKey.q
    );

    const r =
        randomOddBigInt(
            publicKey.q.toString(2).length
        ) % publicKey.q;

    const digest = hash(
        publicKey,
        m,
        r
    );

    const hashHex =
        digest.toString(16);

    return {

        hash:
            "0x" +
            hashHex
                .slice(-64)
                .padStart(64, "0"),

        checkValue:
            r.toString()

    };

}
module.exports = {
  modExp,
  modInverse,
  egcd,
  isProbablePrime,
  generateSafePrime,
  findGenerator,
  setup,
  hash,
  redact,
  verify,
  messageToInt,
  generateChameleonHash,
};
