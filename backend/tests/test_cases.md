# Test Cases: ProductTracking with ZK delivery confirmation

Setup for every test: deploy `Groth16Verifier`, then `ProductTracking(verifierAddress)`.
Roles: seller = deployer (authorized account), buyer = address recorded at creation, stranger = any other account.
Status numbers: Created = 0, Shipped = 1, Delivered = 2.

Where the results come from:
- Table 1: automated Hardhat run (solc 0.8.20, `npm test`, test file `ProductTracking.test.js`), 13 of 13 passing. The proofs are real Groth16 proofs made with snarkjs.
- Table 2: manual Remix VM runs (Remix 2.6.19, Remix VM Osaka, solc 0.8.20, optimizer 200 runs) on `contract.sol`; screenshots are in the `screenshots` folder.

## Table 1: Automated tests (Hardhat)

| # | Test Case | Input | Expected Output | Actual Output | Status |
|---|-----------|-------|-----------------|---------------|--------|
| **Normal** | | | | | |
| 1 | Create product | seller: `createProduct("Laptop", buyer, Poseidon(secret))` | id 1, status 0, buyer and commitment stored, `ProductCreated` event | id 1, name "Laptop", status 0, productCount 1, `ProductCreated(1, "Laptop", buyer, seller)` | Pass |
| 2 | Full lifecycle with valid proof | seller: `shipProduct(1)`; buyer: `confirmDelivery(1, a, b, c)` with a real proof | status 1 then 2; two `StatusChanged` events (0 to 1, 1 to 2) | status 2; events (0,1) and (1,2); gas used about 253,500 (varies a little per proof) | Pass |
| 13 | Event arguments | ship, then confirm | `StatusChanged(id, 0, 1, seller, t)` and `StatusChanged(id, 1, 2, buyer, t)` | both events emitted with these arguments | Pass |
| **Boundary / edge** | | | | | |
| 5 | Nonexistent product | `shipProduct(0)`, `shipProduct(99)`, `confirmDelivery(99, ...)` | revert "Product does not exist" | reverted "Product does not exist" (all three) | Pass |
| 6 | Ship twice | seller: `shipProduct(1)` twice | second call reverts "Invalid state transition" | reverted "Invalid state transition" | Pass |
| 7 | Confirm before shipping | buyer: `confirmDelivery` with a valid proof while status is 0 | revert "Invalid state transition" (cannot skip Shipped) | reverted "Invalid state transition" | Pass |
| 4 | Invalid creation inputs | name `""`; buyer `0x0`; buyer = seller; commitment 0, = field prime, > field prime | reverts with the matching message; productCount stays 0 | "Name cannot be empty", "Buyer cannot be zero address", "Buyer cannot be the seller", "Invalid commitment" (x3); productCount 0 | Pass |
| **Failure (access control)** | | | | | |
| 3 | Unauthorized create and ship | stranger: `createProduct(...)`, `shipProduct(1)` | revert "Not authorized" | reverted "Not authorized" (both) | Pass |
| **ZK attacks** | | | | | |
| 8 | Wrong secret | buyer submits a valid proof for a different secret | revert "Invalid proof"; the circuit also refuses to build a proof for the wrong secret | reverted "Invalid proof"; proof generation with the wrong secret rejected | Pass |
| 9 | Seller or stranger uses the buyer's proof (front-running) | seller and stranger call `confirmDelivery` with the buyer's valid proof | revert "Not the buyer"; status stays 1 | reverted "Not the buyer" (both); status 1 | Pass |
| 10 | Recipient bound inside the proof | call `verifier.verifyProof` with the buyer's proof, recipient = buyer, then recipient = stranger | true, then false | true, then false | Pass |
| 11 | Reuse a proof on another product | two products, same buyer and same commitment; proof made for id 1 submitted for id 2 | id 2: revert "Invalid proof"; id 1 still confirms | id 2 reverted "Invalid proof"; id 1 status 2; id 2 status 1 | Pass |
| 12 | Replay after delivery | buyer submits the same valid proof twice | second call reverts "Product already delivered" | reverted "Product already delivered" | Pass |

## Table 2: Manual tests (Remix VM)

Accounts in Remix VM: Account 1 = seller (deployer), Account 2 `0xAb8483F64d9C6d1EcF9b849Ae677dD3315835cb2` = buyer, Account 3 = stranger.

| # | Test Case | Input | Expected Output | Actual Output | Status | Screenshot |
|---|-----------|-------|-----------------|---------------|--------|------------|
| A | Valid lifecycle (normal) | Account 1: `createProduct("Laptop", buyer, commitment)`, `shipProduct(1)`; Account 2: `confirmDelivery(1, a, b, c)`; `products(1)` | status 2; `StatusChanged` events in the log | Green tick, `logs: 1` (StatusChanged); `products(1)` returned name Laptop, buyer 0xAb84...35cb2, status 2 | Pass | `03_valid_lifecycle.png` |
| B | Unauthorized create (failure) | Account 3: `createProduct("Fake", buyer, commitment)` | revert "Not authorized" | Reverted: "Not authorized" (from 0x4B2...C02db, logs 0) | Pass | `04_invalid_unauthorized.png` |
| C | Proof reused on another product (failure, ZK) | product 2 for the same buyer with a new commitment, shipped; Account 2: `confirmDelivery(2, a, b, c)` using product 1's proof | revert "Invalid proof" | Reverted: "Invalid proof" (from 0xAb8...35cb2, id 2) | Pass | `05_invalid_proof.png` |
| D | Seller confirms delivery (edge) | Account 1: `confirmDelivery(1, a, b, c)` | revert "Not the buyer" | Reverted: "Not the buyer" (from 0x5B3...eddC4) | Pass | `06_edge_seller_confirms.png` |
| E | Move a delivered product (edge, the assignment's example) | Account 1: `shipProduct(1)` after delivery | revert "Product already delivered" | Reverted: "Product already delivered" (from 0x5B3...eddC4, logs 0) | Pass | `07_edge_replay.png` |
| F | Confirm before shipping (edge, unplanned) | Product 2 not yet shipped; Account 2: `confirmDelivery(2, a, b, c)` | revert "Invalid state transition" (cannot skip Shipped) | Reverted: "Invalid state transition" (from 0xAb8...35cb2) | Pass | `08_bonus_confirm_before_ship.png` |
