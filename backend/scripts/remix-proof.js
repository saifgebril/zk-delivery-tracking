// Prints ready-to-paste values for testing confirmDelivery by hand in Remix.
// Usage: node scripts/remix-proof.js <buyerAddress> <productId>
// Example (Remix VM Account 2, first product):
//   node scripts/remix-proof.js 0xAb8483F64d9C6d1EcF9b849Ae677dD3315835cb2 1
const path = require("path");
const crypto = require("crypto");
const snarkjs = require("snarkjs");
const { buildPoseidon } = require("circomlibjs");

const build = path.join(__dirname, "..", "circuits", "build");

async function main() {
  const [buyer, productId] = process.argv.slice(2);
  if (!/^0x[0-9a-fA-F]{40}$/.test(buyer || "") || !productId) {
    console.log("Usage: node scripts/remix-proof.js <buyerAddress> <productId>");
    process.exit(1);
  }

  // 31 random bytes always fit inside the circuit's number field.
  const secret = BigInt("0x" + crypto.randomBytes(31).toString("hex"));
  const poseidon = await buildPoseidon();
  const commitment = poseidon.F.toObject(poseidon([secret]));

  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    { secret, commitment, productId: BigInt(productId), recipient: BigInt(buyer) },
    path.join(build, "delivery_js", "delivery.wasm"),
    path.join(build, "delivery_final.zkey"),
  );
  // exportSolidityCallData returns "[a],[b],[c],[pub]" with b's coordinates already in Solidity order.
  const [a, b, c] = JSON.parse("[" + (await snarkjs.groth16.exportSolidityCallData(proof, publicSignals)) + "]");

  console.log("\n1) createProduct (as the seller)");
  console.log("   name:       Laptop");
  console.log("   buyer:     ", buyer);
  console.log("   commitment:", commitment.toString());
  console.log("\n2) shipProduct (as the seller):", productId);
  console.log("\n3) confirmDelivery (switch to the buyer account)");
  console.log("   id:", productId);
  console.log("   a: ", JSON.stringify(a));
  console.log("   b: ", JSON.stringify(b));
  console.log("   c: ", JSON.stringify(c));
  console.log("\nSecret (keep private, only for your notes):", "0x" + secret.toString(16));
  process.exit(0); // snarkjs leaves worker threads open
}

main().catch((e) => { console.error(e); process.exit(1); });
