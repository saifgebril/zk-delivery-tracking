// Delivery proof: shows the buyer knows the secret behind the commitment, without revealing it
pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";

// secret is private, commitment, productId and recipient are public.
// productId and recipient are just squared, that's enough to make circom keep them in the proof
template DeliveryProof() {
    signal input secret;

    signal input commitment;
    signal input productId;
    signal input recipient;

    component h = Poseidon(1);
    h.inputs[0] <== secret;
    h.out === commitment;

    signal idSquared;
    signal recipientSquared;
    idSquared <== productId * productId;
    recipientSquared <== recipient * recipient;
}

component main {public [commitment, productId, recipient]} = DeliveryProof();
