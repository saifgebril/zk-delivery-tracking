# ZK circuit: proof of delivery

`delivery.circom` proves knowledge of a secret whose Poseidon hash equals the commitment stored on-chain,
bound to a product id and a recipient address. Public signal order: commitment, productId, recipient.

## Commands (run from the project root, in order)
Or just run `npm run build:circuit`, which does all of them (`scripts/build-circuit.js`).

1. Compile: `./tools/circom.exe circuits/delivery.circom --r1cs --wasm --sym -l node_modules -o circuits/build`
2. Phase 1 (powers of tau): generated locally as `pot12_final_local.ptau` with `snarkjs powersoftau new bn128 12`,
   `powersoftau contribute`, `powersoftau prepare phase2`. (The public Hermez file was unreachable, HTTP 403, on 2026-12-08.)
3. Phase 2: `snarkjs groth16 setup delivery.r1cs <ptau> delivery_0000.zkey`
4. Contribute randomness: `snarkjs zkey contribute delivery_0000.zkey delivery_final.zkey --name="project contribution" -e=<random>`
5. Export verification key: `snarkjs zkey export verificationkey delivery_final.zkey verification_key.json`
6. Check the zkey: `snarkjs zkey verify delivery.r1cs <ptau> delivery_final.zkey`
7. Export the verifier: `snarkjs zkey export solidityverifier delivery_final.zkey contracts/Verifier.sol`

## Output files
- `.r1cs`: the circuit as a Rank-1 Constraint System (the math the proof must satisfy).
- `.wasm` (`delivery_js/`): witness generator; turns inputs into all circuit wire values.
- `.sym`: maps constraint wire numbers to signal names (debugging only).
- `.ptau`: phase-1 "powers of tau" trusted-setup parameters, reusable by any circuit of this size.
- `.zkey`: circuit-specific proving key (`delivery_final.zkey` is the one used to make proofs).
- `verification_key.json`: public verification key, for off-chain verification with snarkjs.
- `contracts/Verifier.sol`: the same verification key baked into a Solidity contract (`Groth16Verifier`).

Note: a locally generated ptau is fine for coursework but is a single-party setup, so it is not trustworthy in production.
