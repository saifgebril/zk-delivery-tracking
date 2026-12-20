# Demo script: Product Tracking System (5 minutes)

Deck: `docs/slides/ProductTracking_Presentation.pptx` (10 slides, full talk text is in each slide's speaker notes).
The assignment accepts "a live demo or a 5-minute PowerPoint". Plan: deliver the deck in 5 minutes. If time allows, run the live demo (section 2) after slide 10 as the extra. If you only get 5 minutes in total, skip slide 7's detail and do a 2-minute version of the demo instead of slides 8 and 9.

## 1. Timed talk (5:00)

| Time | Slide | What to say |
|---|---|---|
| 0:00-0:15 | 1 Title | "This is my Product Tracking System: a Solidity contract that tracks a product from Created to Shipped to Delivered, with a zero-knowledge delivery code and a web interface." |
| 0:15-0:45 | 2 Problem | "Sellers, couriers and buyers keep separate records that can be edited or disputed. A blockchain gives one history nobody can rewrite. The hard part is proving the buyer really received the box." |
| 0:45-1:15 | 3 Design | "The contract uses all required constructs: an enum for states, a Product struct, a mapping for storage, an onlyAuthorized modifier, and events that log every change." |
| 1:15-1:45 | 4 State machine | "A product moves forward one step only. One line, new status equals current plus one, blocks going backwards, skipping and repeating. I removed updateStatus because it would bypass the proof." |
| 1:45-2:25 | 5 ZK code | "Sending a secret code to the chain would expose it. So only its Poseidon hash is stored. The secret is a QR code in the box. The buyer's browser proves it knows the secret without revealing it, and the Verifier contract checks the proof." |
| 2:25-2:55 | 6 Proof binding | "The contract builds the public inputs itself: the stored commitment, the product id and the caller's address. That stops copied proofs, replays, cross-product reuse and a seller faking delivery." |
| 2:55-3:25 | 7 dApp | "A normal web app trusts a company server. This dApp talks to the contract through MetaMask, and the timeline is rebuilt from on-chain events. These screenshots are from my local test run." |
| 3:25-3:55 | 8 Testing | "13 of 13 automated tests pass. The circuit has 417 constraints and confirming delivery costs about 253,500 gas. In Remix all six manual tests pass: here the buyer succeeds, and the seller with the same proof is rejected." |
| 3:55-4:25 | 9 Limits | "Honest limits: the trusted setup was done by one person, so production needs a multi-party ceremony. One seller account, public product names, and a lost QR means no confirmation." |
| 4:25-5:00 | 10 Demo / thanks | "It is deployed: here in Remix, verifier first, then the tracking contract, and live on Sepolia at this address. Now the live flow. Thank you, questions welcome." |

## 2. Live demo steps (about 3 minutes)

The full click-by-click table with what to say is in `docs/study/DEMO_DAY.md` (rehearsed on Sepolia on 2026-12-08). Short version:

1. Seller (MetaMask Account 1): create `Phone` for buyer `0x554094295CDfAD76Cd7fb846A91E32943ef79eC8`, Confirm.
2. Download QR PNG + Copy code, then "I have saved it".
3. Mark as shipped, Confirm.
4. Still seller: paste the code in the "Attack demo" box -> red "Blocked by the contract: Not the buyer" (no gas, no popup).
5. MetaMask -> Account 2: the page reloads and reconnects by itself ("Buyer of 2 products").
6. Upload QR image -> Confirm delivery -> proof in the browser -> Confirm -> Delivered, 3 timeline entries.
7. Click "tx" next to "Shipped -> Delivered" to open Etherscan.

## 3. Recovery drill

| Problem | Fix |
|---|---|
| Nothing happens after a click | The MetaMask popup is hidden: click the fox icon. |
| MetaMask on the wrong network | Switch to Sepolia in MetaMask (or the app's "Switch to Sepolia" button); the page reloads itself. |
| Transaction stuck or pending | Say "Sepolia can be slow." Keep explaining the design for 30 to 60 s. Do not resend. |
| Proof is slow | Fill the time: "it is doing the Groth16 maths in the browser". Do not click twice. |
| Page reloaded mid-demo | It reconnects by itself; products and timeline are rebuilt from the chain. Only the on-screen QR is lost, which is why you downloaded it in step 2. |
| Lost the QR file | Say so honestly, it is the stated limitation, and use product #1 from the rehearsal to show the history. |

## 4. Backup plan

1. Sepolia down: open sepolia.etherscan.io/address/0xca8500286674f6130c32A5CaA047b5730a1BB99e and show product #1's real transactions from the rehearsal, then slide 8's Remix screenshots.
2. Local chain: press `Ctrl + Shift + B` in VS Code, then open http://localhost:5173 in a Chrome **Incognito** window (MetaMask is off there, so the "Local test wallet" button appears). Account 0 is the seller, Account 1 `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` the buyer, Account 2 the stranger.

## 5. Likely professor questions

1. **Why zero-knowledge and not a plain hash check?** With a plain check the buyer must send the secret (or the preimage) to the contract. Everything on-chain is public, so anyone watching the mempool could copy it and confirm first. With a proof, the secret never leaves the buyer's browser.
2. **Public versus private inputs?** Private: the secret. Public: the commitment (Poseidon of the secret, stored at creation), the product id and the recipient address. The contract builds the public inputs itself from storage and `msg.sender`, so the caller cannot choose them.
3. **Why Poseidon?** It works natively on the field numbers the circuit uses, so the hash costs far fewer constraints than SHA-256 or keccak (hundreds versus tens of thousands). Our whole circuit is 417 constraints, so proofs are fast in the browser. Poseidon comes from circomlib; I did not write my own hash.
4. **What is the trusted-setup risk?** Groth16 needs a setup that produces proving and verification keys. The public Hermez file was unreachable, so I generated phases 1 and 2 locally, alone. Whoever runs a single-party setup could in theory keep secret material and forge proofs. Production fix: a multi-party ceremony, safe if at least one participant is honest. This is a stated limitation.
5. **What stops a copied proof?** Two walls. `confirmDelivery` requires `msg.sender == product.buyer`. And the proof itself was built with the buyer's address as the public `recipient`; with another address the verification fails (automated test 10 checks this alone). Also the product id is bound, so a proof for product 1 fails on product 2 (test 11), and a second use after delivery reverts (test 12).
6. **Why was `updateStatus` removed?** It let the seller set any next status, including Delivered, which would bypass the proof. Now there are only two doors: `shipProduct` (seller) and `confirmDelivery` (buyer plus proof), both going through `_advance`, which enforces new = current + 1.
7. **Why is the verifier immutable?** If the address could be changed, the seller could point the contract at a fake verifier that always returns true and confirm any delivery. Immutable means it is fixed in the constructor and nobody can swap it.
8. **What is an event, and what does indexed mean?** An event is a log entry written to the transaction receipt: cheap, permanent, readable off-chain, but not readable by contracts. It is our audit trail ("log all state changes"). `indexed` fields are searchable topics, so the frontend can ask for all `StatusChanged` events for product id 3 to draw the timeline. At most three fields per event can be indexed.
