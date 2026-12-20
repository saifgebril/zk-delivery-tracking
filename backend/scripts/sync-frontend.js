// Copies build outputs into the frontend: the ABI (from Hardhat artifacts) and the
// circuit files the browser needs to generate proofs. Run: node scripts/sync-frontend.js
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const frontend = path.join(root, "..", "frontend");

function copy(from, to) {
  if (!fs.existsSync(from)) {
    console.error(`Missing: ${from}\nBuild it first (npx hardhat compile / npm run build:circuit).`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  console.log(`Copied ${path.relative(root, from)} -> ${path.relative(root, to)}`);
}

// The artifact holds much more than the ABI, so we extract only the abi field.
const artifactPath = path.join(root, "artifacts", "contracts", "ProductTracking.sol", "ProductTracking.json");
if (!fs.existsSync(artifactPath)) {
  console.error(`Missing: ${artifactPath}\nRun: npx hardhat compile`);
  process.exit(1);
}
const abi = JSON.parse(fs.readFileSync(artifactPath, "utf8")).abi;
const abiTarget = path.join(frontend, "src", "abi", "ProductTracking.json");
fs.writeFileSync(abiTarget, JSON.stringify(abi, null, 2));
console.log(`Wrote ABI (${abi.length} entries) -> ${path.relative(root, abiTarget)}`);

const build = path.join(root, "circuits", "build");
const zkDir = path.join(frontend, "public", "zk");
copy(path.join(build, "delivery_js", "delivery.wasm"), path.join(zkDir, "delivery.wasm"));
copy(path.join(build, "delivery_final.zkey"), path.join(zkDir, "delivery_final.zkey"));
