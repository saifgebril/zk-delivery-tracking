# Product Tracking dApp (frontend)

React + Vite + ethers v6. Talks to the `ProductTracking` contract and builds the zero-knowledge
delivery proof in the browser (snarkjs).

## Run locally (Hardhat)

Run these from the project root unless noted. Use a separate terminal for the node.

1. Start a local chain (leave it running): `npx hardhat node`
2. Build the circuit files if `circuits/build/` is missing: `npm run build:circuit`
3. Compile the contracts: `npx hardhat compile`
4. Copy the ABI and circuit files into the frontend: `node scripts/sync-frontend.js`
5. Deploy: `npx hardhat run scripts/deploy-local.js --network localhost`
6. Install and start the frontend: `cd frontend`, then `npm install`, then `npm run dev`
7. Open the printed URL. Click "Local test wallet" (no MetaMask needed).
   Account 0 is the seller, account 1 the buyer, account 2 a stranger.

Hardhat's chain lives in memory. If you restart `npx hardhat node`, all contracts are gone, so redo
step 5 (and reload the page).

## Point at Sepolia

1. Deploy `Groth16Verifier`, then `ProductTracking(verifierAddress)` to Sepolia (for example from Remix).
2. Paste the ProductTracking address into `frontend/src/deployments.json` under `"11155111"`.
   The ABI is the same as local, so nothing else changes.
3. In MetaMask select Sepolia and click "Connect MetaMask". The deployer account is the seller.

## Notes

- The delivery secret is never stored on-chain or by the app. The seller must print or save the QR code.
- `public/zk/` holds the circuit files (`delivery.wasm`, `delivery_final.zkey`); they are copied by
  `scripts/sync-frontend.js`.
- Extra dev dependency: `vite-plugin-node-polyfills` (snarkjs and circomlibjs need `Buffer` and `process`).
