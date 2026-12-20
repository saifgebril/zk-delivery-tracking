// 13 Hardhat tests for ProductTracking, all using real Groth16 proofs

const { expect } = require("chai");
const { ethers } = require("hardhat");
const path = require("path");
const crypto = require("crypto");
const snarkjs = require("snarkjs");
const { buildPoseidon } = require("circomlibjs");

const WASM = path.join(__dirname, "..", "circuits", "build", "delivery_js", "delivery.wasm");
const ZKEY = path.join(__dirname, "..", "circuits", "build", "delivery_final.zkey");
const FIELD = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;

describe("ProductTracking (ZK delivery)", () => {
  let poseidon, verifier, c, seller, buyer, stranger, buyer2;

  // Poseidon(secret), the value the seller stores on-chain
  const commit = (secret) => poseidon.F.toObject(poseidon([secret]));
  // random 248-bit secret, always fits in the field
  const randomSecret = () => BigInt("0x" + crypto.randomBytes(31).toString("hex"));

  // makes a real proof and formats it for Solidity
  async function makeProof(secret, commitment, id, recipientAddress) {
    const { proof, publicSignals } = await snarkjs.groth16.fullProve(
      { secret, commitment, productId: BigInt(id), recipient: BigInt(recipientAddress) },
      WASM,
      ZKEY
    );
    const calldata = await snarkjs.groth16.exportSolidityCallData(proof, publicSignals);
    const [a, b, cc] = JSON.parse("[" + calldata + "]");
    return { a, b, c: cc, publicSignals };
  }

  // seller creates a product for this buyer, returns the id and secret
  async function createFor(buyerSigner, secret = randomSecret(), commitment = commit(secret), name = "Laptop") {
    await c.connect(seller).createProduct(name, buyerSigner.address, commitment);
    return { id: await c.productCount(), secret, commitment };
  }

  before(async () => {
    poseidon = await buildPoseidon();
  });

  // fresh verifier and contract before every test
  beforeEach(async () => {
    [seller, buyer, stranger, buyer2] = await ethers.getSigners();
    verifier = await (await ethers.getContractFactory("Groth16Verifier")).deploy();
    c = await (await ethers.getContractFactory("ProductTracking")).deploy(await verifier.getAddress());
  });

  it("1 create product (valid)", async () => {
    const secret = randomSecret();
    const commitment = commit(secret);
    await expect(c.createProduct("Laptop", buyer.address, commitment))
      .to.emit(c, "ProductCreated")
      .withArgs(1, "Laptop", buyer.address, seller.address);
    const p = await c.products(1);
    expect(p.id).to.equal(1n);
    expect(p.name).to.equal("Laptop");
    expect(p.buyer).to.equal(buyer.address);
    expect(p.commitment).to.equal(commitment);
    expect(p.status).to.equal(0n);
    expect(await c.productCount()).to.equal(1n);
  });

  it("2 full lifecycle (valid): create, ship, buyer confirms with valid proof", async () => {
    const { id, secret, commitment } = await createFor(buyer);
    await c.shipProduct(id);
    const { a, b, c: cc } = await makeProof(secret, commitment, id, buyer.address);
    const tx = await c.connect(buyer).confirmDelivery(id, a, b, cc);
    const receipt = await tx.wait();
    console.log("      confirmDelivery gasUsed:", receipt.gasUsed.toString());
    expect((await c.products(id)).status).to.equal(2n);

    const events = await c.queryFilter(c.filters.StatusChanged(id));
    expect(events.length).to.equal(2);
    expect([events[0].args.from, events[0].args.to]).to.deep.equal([0n, 1n]);
    expect([events[1].args.from, events[1].args.to]).to.deep.equal([1n, 2n]);
  });

  it("3 unauthorized create and ship by stranger", async () => {
    await expect(c.connect(stranger).createProduct("X", buyer.address, commit(5n))).to.be.revertedWith("Not authorized");
    const { id } = await createFor(buyer);
    await expect(c.connect(stranger).shipProduct(id)).to.be.revertedWith("Not authorized");
  });

  it("4 invalid createProduct inputs", async () => {
    const cm = commit(5n);
    await expect(c.createProduct("", buyer.address, cm)).to.be.revertedWith("Name cannot be empty");
    await expect(c.createProduct("X", ethers.ZeroAddress, cm)).to.be.revertedWith("Buyer cannot be zero address");
    await expect(c.createProduct("X", seller.address, cm)).to.be.revertedWith("Buyer cannot be the seller");
    await expect(c.createProduct("X", buyer.address, 0n)).to.be.revertedWith("Invalid commitment");
    await expect(c.createProduct("X", buyer.address, FIELD)).to.be.revertedWith("Invalid commitment");
    await expect(c.createProduct("X", buyer.address, FIELD + 1n)).to.be.revertedWith("Invalid commitment");
    expect(await c.productCount()).to.equal(0n);
  });

  it("5 nonexistent product", async () => {
    const z = [0, 0];
    const zb = [z, z];
    await expect(c.shipProduct(0)).to.be.revertedWith("Product does not exist");
    await expect(c.shipProduct(99)).to.be.revertedWith("Product does not exist");
    await expect(c.connect(buyer).confirmDelivery(99, z, zb, z)).to.be.revertedWith("Product does not exist");
  });

  it("6 ship twice", async () => {
    const { id } = await createFor(buyer);
    await c.shipProduct(id);
    await expect(c.shipProduct(id)).to.be.revertedWith("Invalid state transition");
  });

  it("7 confirm before shipping (with a valid proof)", async () => {
    const { id, secret, commitment } = await createFor(buyer);
    const { a, b, c: cc } = await makeProof(secret, commitment, id, buyer.address);
    await expect(c.connect(buyer).confirmDelivery(id, a, b, cc)).to.be.revertedWith("Invalid state transition");
  });

  it("8 wrong secret", async () => {
    const { id, commitment } = await createFor(buyer);
    await c.shipProduct(id);
    const other = randomSecret();
    const { a, b, c: cc } = await makeProof(other, commit(other), id, buyer.address);
    await expect(c.connect(buyer).confirmDelivery(id, a, b, cc)).to.be.revertedWith("Invalid proof");
    await expect(makeProof(other, commitment, id, buyer.address)).to.be.rejected;
  });

  it("9 seller and stranger cannot confirm (front-running copy of buyer's proof)", async () => {
    const { id, secret, commitment } = await createFor(buyer);
    await c.shipProduct(id);
    const { a, b, c: cc } = await makeProof(secret, commitment, id, buyer.address);
    await expect(c.connect(seller).confirmDelivery(id, a, b, cc)).to.be.revertedWith("Not the buyer");
    await expect(c.connect(stranger).confirmDelivery(id, a, b, cc)).to.be.revertedWith("Not the buyer");
    expect((await c.products(id)).status).to.equal(1n);
  });

  it("10 recipient binding at verifier level", async () => {
    const { id, secret, commitment } = await createFor(buyer);
    const { a, b, c: cc } = await makeProof(secret, commitment, id, buyer.address);
    expect(await verifier.verifyProof(a, b, cc, [commitment, id, BigInt(buyer.address)])).to.equal(true);
    expect(await verifier.verifyProof(a, b, cc, [commitment, id, BigInt(stranger.address)])).to.equal(false);
  });

  it("11 cross-product reuse of a proof", async () => {
    const secret = randomSecret();
    const commitment = commit(secret);
    const p1 = await createFor(buyer, secret, commitment);
    const p2 = await createFor(buyer, secret, commitment);
    await c.shipProduct(p1.id);
    await c.shipProduct(p2.id);
    const proof1 = await makeProof(secret, commitment, p1.id, buyer.address);
    await expect(c.connect(buyer).confirmDelivery(p2.id, proof1.a, proof1.b, proof1.c)).to.be.revertedWith("Invalid proof");
    await c.connect(buyer).confirmDelivery(p1.id, proof1.a, proof1.b, proof1.c);
    expect((await c.products(p1.id)).status).to.equal(2n);
    expect((await c.products(p2.id)).status).to.equal(1n);
  });

  it("12 replay after delivery", async () => {
    const { id, secret, commitment } = await createFor(buyer);
    await c.shipProduct(id);
    const { a, b, c: cc } = await makeProof(secret, commitment, id, buyer.address);
    await c.connect(buyer).confirmDelivery(id, a, b, cc);
    await expect(c.connect(buyer).confirmDelivery(id, a, b, cc)).to.be.revertedWith("Product already delivered");
  });

  it("13 events on ship and confirm", async () => {
    const { id, secret, commitment } = await createFor(buyer);
    await expect(c.shipProduct(id)).to.emit(c, "StatusChanged").withArgs(id, 0, 1, seller.address, (t) => t > 0n);
    const { a, b, c: cc } = await makeProof(secret, commitment, id, buyer.address);
    await expect(c.connect(buyer).confirmDelivery(id, a, b, cc))
      .to.emit(c, "StatusChanged")
      .withArgs(id, 1, 2, buyer.address, (t) => t > 0n);
  });
});
