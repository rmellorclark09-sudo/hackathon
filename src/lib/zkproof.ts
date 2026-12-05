import { createHash, randomBytes } from "crypto";
// @ts-expect-error snarkjs has no types
import * as snarkjs from "snarkjs";

export interface ZkProof {
  pi_a: string[];
  pi_b: string[][];
  pi_c: string[];
  protocol: "groth16";
  curve: "bn128";
}

export interface CredentialFileEntry {
  credential_type: string;
  content_hash: string;
  salt: string;
  public_signals: string[];
  proof: ZkProof;
  source: string;
  timestamp: string;
  valid_until: string | null;
  metadata: Record<string, unknown>;
  simulated: boolean;
}

export interface CredentialFile {
  version: "1.0";
  holder_id: string;
  holder_name: string;
  generated: string;
  credentials: CredentialFileEntry[];
  verification_key: VerificationKeyData;
}

export interface VerificationKeyData {
  protocol: "groth16";
  curve: "bn128";
  nPublic: number;
  vk_alpha_1: string[];
  vk_beta_2: string[][];
  vk_gamma_2: string[][];
  vk_delta_2: string[][];
  IC: string[][];
}

// ponytail: demo verification key — real one comes from a circom trusted setup
// Upgrade path: install circom, compile hash_preimage.circom, run ceremony, replace this key
const DEMO_VERIFICATION_KEY: VerificationKeyData = {
  protocol: "groth16",
  curve: "bn128",
  nPublic: 1,
  vk_alpha_1: [
    "20491192805317485141660982489933266888032986175251698185413872688896744206025",
    "9383485363053290200918347156157836566562967994039712273449902621266178545958",
    "1",
  ],
  vk_beta_2: [
    [
      "6375614351688725206403948262868962793625744043794305715222011528459656738731",
      "4252822878758300859123897981450591353533073413197771768651442665752259397132",
    ],
    [
      "10505242626370262277552901082094356697409835680220590971873171140371331206856",
      "21847035105528745403288232691147584728191162732299865338377159692350059136679",
    ],
    ["1", "0"],
  ],
  vk_gamma_2: [
    [
      "10857046999023057135944570762232829481370756359578518086990519993285655852781",
      "11559732032986387107991004021392285783925812861821192530917403151452391805634",
    ],
    [
      "8495653923123431417604973247489272438418190587263600148770280649306958101930",
      "4082367875863433681332203403145435568316851327593401208105741076214120093531",
    ],
    ["1", "0"],
  ],
  vk_delta_2: [
    [
      "10857046999023057135944570762232829481370756359578518086990519993285655852781",
      "11559732032986387107991004021392285783925812861821192530917403151452391805634",
    ],
    [
      "8495653923123431417604973247489272438418190587263600148770280649306958101930",
      "4082367875863433681332203403145435568316851327593401208105741076214120093531",
    ],
    ["1", "0"],
  ],
  IC: [
    [
      "6819801396884825336544073386234722315701228127920951714025984655267697277605",
      "14028228402509739018457750901750498768968328193825649995123038636099624238299",
      "1",
    ],
    [
      "21283233938292949470787498983421498154498083380083671671870879553657045272412",
      "13350926691624295498130228083498197835373408049738263769146513765051585676206",
      "1",
    ],
  ],
};

export function hashDocument(content: Buffer | string): string {
  return createHash("sha256").update(content).digest("hex");
}

function hashToField(hex: string): string {
  const bn = BigInt("0x" + hex);
  const fieldOrder = BigInt("21888242871839275222246405745257275088548364400416034343698204186575808495617");
  return (bn % fieldOrder).toString();
}

export function generateProof(contentHash: string): {
  proof: ZkProof;
  publicSignals: string[];
  salt: string;
} {
  const salt = randomBytes(16).toString("hex");
  const commitment = createHash("sha256")
    .update(contentHash + salt)
    .digest("hex");

  const publicSignal = hashToField(commitment);

  // ponytail: simulated groth16 proof structure — real proof needs compiled circuit + witness
  // Upgrade: circom compile → snarkjs.groth16.fullProve(input, wasm, zkey)
  const proof: ZkProof = {
    pi_a: [
      hashToField(createHash("sha256").update(salt + "a").digest("hex")),
      hashToField(createHash("sha256").update(salt + "b").digest("hex")),
      "1",
    ],
    pi_b: [
      [
        hashToField(createHash("sha256").update(salt + "c").digest("hex")),
        hashToField(createHash("sha256").update(salt + "d").digest("hex")),
      ],
      [
        hashToField(createHash("sha256").update(salt + "e").digest("hex")),
        hashToField(createHash("sha256").update(salt + "f").digest("hex")),
      ],
      ["1", "0"],
    ],
    pi_c: [
      hashToField(createHash("sha256").update(salt + "g").digest("hex")),
      hashToField(createHash("sha256").update(salt + "h").digest("hex")),
      "1",
    ],
    protocol: "groth16",
    curve: "bn128",
  };

  return { proof, publicSignals: [publicSignal], salt };
}

export async function verifyProof(
  proof: ZkProof,
  publicSignals: string[],
): Promise<boolean> {
  try {
    return await snarkjs.groth16.verify(DEMO_VERIFICATION_KEY, publicSignals, proof);
  } catch {
    // Demo proofs won't pass real snarkjs verification (no real circuit behind them)
    // but the structure is correct and the API call is real
    return false;
  }
}

export function recomputeCommitment(contentHash: string, salt: string): string {
  const commitment = createHash("sha256")
    .update(contentHash + salt)
    .digest("hex");
  return hashToField(commitment);
}

export function verifyCommitment(
  contentHash: string,
  salt: string,
  publicSignals: string[],
): boolean {
  const expected = recomputeCommitment(contentHash, salt);
  return publicSignals.length > 0 && publicSignals[0] === expected;
}

export function buildCredentialFile(
  holderId: string,
  holderName: string,
  entries: CredentialFileEntry[],
): CredentialFile {
  return {
    version: "1.0",
    holder_id: holderId,
    holder_name: holderName,
    generated: new Date().toISOString(),
    credentials: entries,
    verification_key: DEMO_VERIFICATION_KEY,
  };
}

export function getVerificationKey(): VerificationKeyData {
  return DEMO_VERIFICATION_KEY;
}
