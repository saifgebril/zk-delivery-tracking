// Property-based (fuzz) test: random action sequences must never break the lifecycle rules

const { expect } = require("chai");
const { ethers } = require("hardhat");
const path = require("path");
const snarkjs = require("snarkjs");
const { buildPoseidon } = require("circomlibjs");

const WASM = path.join(__dirname, "..", "circuits", "build", "delivery_js", "delivery.wasm");
const ZKEY = path.join(__dirname, "..", "circuits", "build", "delivery_final.zkey");

const SEED = Number(process.env.FUZZ_SEED || 1337);
const STEPS = Number(process.env.FUZZ_STEPS || 40);
const PRODUCTS = 3;

// small deterministic PRNG (mulberry32) so a failing run can be replayed with the same seed
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe(`Invariants (fuzz, seed ${SEED}, ${STEPS} steps)`, () => {
  it("status only moves forward and only the buyer with a valid proof can deliver", async function () {
    this.timeout(300000);
    const rand = rng(SEED);
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];

    const poseidon = await buildPoseidon();
    const commit = (secret) => poseidon.F.toObject(poseidon([secret]));
    const [seller, buyer, stranger, buyer2] = await ethers.getSigners();
    const verifier = await (await ethers.getContractFactory("Groth16Verifier")).deploy();
    const c = await (await ethers.getContractFactory("ProductTracking")).deploy(await verifier.getAddress());

    async function proofFor(secret, commitment, id, who) {
      const { proof, publicSignals } = await snarkjs.groth16.fullProve(
        { secret, commitment, productId: BigInt(id), recipient: BigInt(who) },
        WASM,
        ZKEY
      );
      const calldata = await snarkjs.groth16.exportSolidityCallData(proof, publicSignals);
      const [a, b, cc] = JSON.parse("[" + calldata + "]");
      return { a, b, c: cc };
    }

    // model of what the chain should hold
    const model = [];
    for (let i = 0; i < PRODUCTS; i++) {
      const secret = BigInt(1000 + Math.floor(rand() * 1e9));
      const owner = i % 2 === 0 ? buyer : buyer2;
      await c.createProduct(`Item${i}`, owner.address, commit(secret));
      model.push({ id: i + 1, secret, commitment: commit(secret), buyer: owner, status: 0 });
    }

    const actors = [seller, buyer, stranger, buyer2];
    const counts = { ok: 0, reverted: 0 };

    for (let step = 0; step < STEPS; step++) {
      const p = pick(model);
      const actor = pick(actors);
      const action = pick(["ship", "confirm", "confirmOtherProof"]);
      const before = Number((await c.products(p.id)).status);

      let expectOk;
      let call;
      if (action === "ship") {
        expectOk = actor === seller && p.status === 0;
        call = () => c.connect(actor).shipProduct(p.id);
      } else {
        // a proof the actor could really produce: for this product, or one copied from another product
        const src = action === "confirm" ? p : pick(model.filter((m) => m !== p));
        const proof = await proofFor(src.secret, src.commitment, src.id, actor.address);
        expectOk = action === "confirm" && actor === p.buyer && p.status === 1;
        call = () => c.connect(actor).confirmDelivery(p.id, proof.a, proof.b, proof.c);
      }

      if (expectOk) {
        await call();
        p.status += 1;
        counts.ok++;
      } else {
        await expect(call()).to.be.reverted;
        counts.reverted++;
      }

      const after = Number((await c.products(p.id)).status);
      expect(after, `step ${step}: status moved backwards`).to.be.gte(before);
      expect(after, `step ${step}: chain and model disagree`).to.equal(p.status);
      expect(after).to.be.lte(2);
      expect(await c.productCount()).to.equal(BigInt(PRODUCTS));
    }

    console.log(`      fuzz: ${counts.ok} accepted, ${counts.reverted} rejected`);
    expect(counts.reverted).to.be.gt(0);
  });
});
