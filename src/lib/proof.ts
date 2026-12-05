import { createHash } from "crypto";
import type { CredentialProof, VerificationResult } from "./types";

const MAX_PROOF_AGE_DAYS = 90;

export function hashContent(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

export function verifyCredential(proof: CredentialProof): VerificationResult {
  const now = new Date();
  const checks = {
    has_proof: proof.proof_type !== null && proof.content_hash !== null,
    not_expired: proof.valid_until === null || new Date(proof.valid_until) > now,
    timestamp_recent:
      proof.valid_until === null || // non-expiring credentials don't need fresh proofs
      (proof.timestamp !== null &&
        daysBetween(new Date(proof.timestamp), now) <= MAX_PROOF_AGE_DAYS),
    hash_present: proof.content_hash !== null && proof.content_hash.length === 64,
  };

  if (proof.status === "suspended") {
    return { credential_type: proof.credential_type, passed: false, checks, message: "Registration suspended — cannot proceed" };
  }
  if (proof.status === "not_submitted") {
    return { credential_type: proof.credential_type, passed: false, checks, message: "Not yet submitted" };
  }
  if (!checks.has_proof) {
    return { credential_type: proof.credential_type, passed: false, checks, message: "No proof available" };
  }
  if (!checks.not_expired) {
    return { credential_type: proof.credential_type, passed: false, checks, message: "Credential has expired — renewal required" };
  }
  if (!checks.timestamp_recent) {
    return { credential_type: proof.credential_type, passed: false, checks, message: `Proof is older than ${MAX_PROOF_AGE_DAYS} days — re-verification recommended` };
  }
  if (proof.status === "verified_with_conditions") {
    return { credential_type: proof.credential_type, passed: true, checks, message: "Verified with conditions — review conditions before granting scope" };
  }

  return { credential_type: proof.credential_type, passed: true, checks, message: "Verified" };
}

export function verifyAll(credentials: CredentialProof[]): {
  results: VerificationResult[];
  allPassed: boolean;
  summary: string;
} {
  const results = credentials.map(verifyCredential);
  const failed = results.filter((r) => !r.passed);
  const allPassed = failed.length === 0;
  const summary = allPassed
    ? "All credentials verified — ready for scope decision"
    : `${failed.length} credential${failed.length === 1 ? "" : "s"} need${failed.length === 1 ? "s" : ""} attention`;
  return { results, allPassed, summary };
}

function daysBetween(a: Date, b: Date): number {
  return Math.abs(b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24);
}
