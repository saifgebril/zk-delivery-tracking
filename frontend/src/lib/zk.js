// ZK helpers for the browser: the secret, its commitment and the proof

let poseidonPromise
// builds Poseidon once and reuses it, it's slow to build
function getPoseidon() {
  poseidonPromise ??= import('circomlibjs').then((m) => m.buildPoseidon())
  return poseidonPromise
}

// random 248-bit secret, always smaller than the circuit's field
export function newSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(31))
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return BigInt('0x' + hex)
}

// commitment = Poseidon(secret)
export async function commitmentOf(secret) {
  const poseidon = await getPoseidon()
  return poseidon.F.toObject(poseidon([secret]))
}

// the text that goes inside the QR code
export function encodeCode(productId, secret) {
  return JSON.stringify({ product: productId, secret: '0x' + secret.toString(16).padStart(62, '0') })
}

// reads a QR code back into product id and secret
export function decodeCode(text) {
  try {
    const data = JSON.parse(text)
    return { productId: Number(data.product), secret: BigInt(data.secret) }
  } catch {
    throw new Error('This does not look like a delivery code')
  }
}

// makes the Groth16 proof in the browser and formats it for the contract
export async function makeProof(secret, commitment, productId, buyerAddress) {
  const snarkjs = await import('snarkjs')
  const inputs = {
    secret: secret.toString(),
    commitment: commitment.toString(),
    productId: String(productId),
    recipient: BigInt(buyerAddress).toString(),
  }
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    inputs,
    '/zk/delivery.wasm',
    '/zk/delivery_final.zkey',
  )
  const calldata = await snarkjs.groth16.exportSolidityCallData(proof, publicSignals)
  const [a, b, c] = JSON.parse('[' + calldata + ']')
  return { a, b, c }
}
