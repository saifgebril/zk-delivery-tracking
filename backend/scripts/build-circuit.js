// Builds the ZK part: compiles the circuit, runs the trusted setup and exports Verifier.sol

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = path.join(__dirname, "..");
const build = path.join(root, "circuits", "build");
const ptau = path.join(build, "pot12_final_local.ptau");
const snarkjs = `node "${path.join(root, "node_modules", "snarkjs", "build", "cli.cjs")}"`;

// runs a shell command and prints it first
function run(cmd) {
  console.log("> " + cmd);
  execSync(cmd, { cwd: root, stdio: "inherit" });
}

fs.mkdirSync(build, { recursive: true });

run(`"${path.join("tools", "circom.exe")}" circuits/delivery.circom --r1cs --wasm --sym -l node_modules -o circuits/build`);

// phase 1 (powers of tau), made locally because the public Hermez file gave a 403
async function getPtau() {
  const p0 = path.join(build, "pot12_0000.ptau");
  const p1 = path.join(build, "pot12_0001.ptau");
  run(`${snarkjs} powersoftau new bn128 12 "${p0}"`);
  run(`${snarkjs} powersoftau contribute "${p0}" "${p1}" --name="local contribution" -e="${crypto.randomBytes(32).toString("hex")}"`);
  run(`${snarkjs} powersoftau prepare phase2 "${p1}" "${ptau}"`);
  fs.rmSync(p0); fs.rmSync(p1);
}

// phase 2 setup for our circuit, then export the Solidity verifier
(async () => {
  if (!fs.existsSync(ptau)) await getPtau();

  const r1cs = path.join(build, "delivery.r1cs");
  const z0 = path.join(build, "delivery_0000.zkey");
  const zf = path.join(build, "delivery_final.zkey");
  const vk = path.join(build, "verification_key.json");
  run(`${snarkjs} groth16 setup "${r1cs}" "${ptau}" "${z0}"`);
  run(`${snarkjs} zkey contribute "${z0}" "${zf}" --name="project contribution" -e="${crypto.randomBytes(32).toString("hex")}"`);
  run(`${snarkjs} zkey export verificationkey "${zf}" "${vk}"`);
  run(`${snarkjs} zkey verify "${r1cs}" "${ptau}" "${zf}"`);

  run(`${snarkjs} zkey export solidityverifier "${zf}" contracts/Verifier.sol`);
  console.log("Build complete.");
})().catch((e) => { console.error(e); process.exit(1); });
