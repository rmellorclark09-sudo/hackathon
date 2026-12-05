import { createHash, randomBytes } from "crypto";
import { readFile } from "fs/promises";
import path from "path";
// @ts-expect-error snarkjs has no types
import * as snarkjs from "snarkjs";
// @ts-expect-error circomlibjs has no types
import { buildPoseidon } from "circomlibjs";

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

const ZK_DIR = path.join(process.cwd(), "public", "zk");

let _poseidon: Awaited<ReturnType<typeof buildPoseidon>> | null = null;
let _vkey: VerificationKeyData | null = null;

async function getPoseidon() {
  if (!_poseidon) _poseidon = await buildPoseidon();
  return _poseidon;
}

async function loadVerificationKey(): Promise<VerificationKeyData> {
  if (!_vkey) {
    const raw = await readFile(path.join(ZK_DIR, "verification_key.json"), "utf-8");
    _vkey = JSON.parse(raw) as VerificationKeyData;
  }
  return _vkey;
}

export function hashDocument(content: Buffer | string): string {
  return createHash("sha256").update(content).digest("hex");
}

function hexToFieldElement(hex: string): bigint {
  const bn = BigInt("0x" + hex);
  const fieldOrder = BigInt("21888242871839275222246405745257275088548364400416034343698204186575808495617");
  return bn % fieldOrder;
}

export async function poseidonCommitment(documentHash: string, salt: string): Promise<string> {
  const poseidon = await getPoseidon();
  const docField = hexToFieldElement(documentHash);
  const saltField = BigInt(salt);
  const hash = poseidon([docField, saltField]);
  return poseidon.F.toString(hash);
}

export async function generateProof(contentHash: string): Promise<{
  proof: ZkProof;
  publicSignals: string[];
  salt: string;
}> {
  const saltBn = BigInt("0x" + randomBytes(16).toString("hex"));
  const salt = saltBn.toString();
  const docField = hexToFieldElement(contentHash);

  const wasmPath = path.join(ZK_DIR, "credential_hash.wasm");
  const zkeyPath = path.join(ZK_DIR, "credential_hash_final.zkey");

  const input = {
    document_hash: docField.toString(),
    salt,
  };

  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    input,
    wasmPath,
    zkeyPath,
  );

  return {
    proof: proof as ZkProof,
    publicSignals: publicSignals as string[],
    salt,
  };
}

export async function verifyProof(
  proof: ZkProof,
  publicSignals: string[],
): Promise<boolean> {
  const vkey = await loadVerificationKey();
  return snarkjs.groth16.verify(vkey, publicSignals, proof);
}

export async function verifyCommitment(
  contentHash: string,
  salt: string,
  publicSignals: string[],
): Promise<boolean> {
  const expected = await poseidonCommitment(contentHash, salt);
  return publicSignals.length > 0 && publicSignals[0] === expected;
}

export function buildCredentialFile(
  holderId: string,
  holderName: string,
  entries: CredentialFileEntry[],
  verificationKey: VerificationKeyData,
): CredentialFile {
  return {
    version: "1.0",
    holder_id: holderId,
    holder_name: holderName,
    generated: new Date().toISOString(),
    credentials: entries,
    verification_key: verificationKey,
  };
}

export async function getVerificationKey(): Promise<VerificationKeyData> {
  return loadVerificationKey();
}
