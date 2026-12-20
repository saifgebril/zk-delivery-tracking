// Deploys the verifier and ProductTracking to a local Hardhat node and records the
// address for the frontend. Run: npx hardhat run scripts/deploy-local.js --network localhost
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners(); // account 0 becomes the seller
  const file = path.join(__dirname, "..", "..", "frontend", "src", "deployments.json");
  const deployments = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};

  // If the node is still running with our contract on it, keep using it so existing
  // products stay visible. A fresh node has no code at that address, so we deploy.
  const existing = deployments["31337"];
  if (existing && (await hre.ethers.provider.getCode(existing)) !== "0x") {
    console.log("ProductTracking already deployed at", existing, "- reusing it");
    return;
  }

  const verifier = await (await hre.ethers.deployContract("Groth16Verifier")).waitForDeployment();
  const verifierAddress = await verifier.getAddress();

  const tracking = await (await hre.ethers.deployContract("ProductTracking", [verifierAddress])).waitForDeployment();
  const trackingAddress = await tracking.getAddress();

  deployments["31337"] = trackingAddress; // keep the other chains' addresses untouched
  fs.writeFileSync(file, JSON.stringify(deployments, null, 2) + "\n");

  console.log("Seller (account 0):", deployer.address);
  console.log("Groth16Verifier:   ", verifierAddress);
  console.log("ProductTracking:   ", trackingAddress);
  console.log("Saved to frontend/src/deployments.json");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
