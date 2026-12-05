pragma circom 2.1.0;

include "../node_modules/circomlib/circuits/poseidon.circom";

// Proves: "I know a document_hash and salt such that
//          Poseidon(document_hash, salt) == public_commitment"
// The hospital sees only the commitment. The document hash stays private.

template CredentialHash() {
    signal input document_hash;  // private: the credential's hash as a field element
    signal input salt;           // private: random blinding factor
    signal output commitment;    // public: Poseidon(document_hash, salt)

    component hasher = Poseidon(2);
    hasher.inputs[0] <== document_hash;
    hasher.inputs[1] <== salt;
    commitment <== hasher.out;
}

component main = CredentialHash();
