import type { Doctor } from "./types";
import {
  generateProof,
  verifyCommitment,
  verifyProof,
  buildCredentialFile,
  getVerificationKey,
  type CredentialFile,
  type CredentialFileEntry,
} from "./zkproof";
import { getRulesForLocation, type EffectiveRule } from "./rules";

export async function generateCredentialFile(doctor: Doctor): Promise<CredentialFile> {
  const vkey = await getVerificationKey();
  const entries: CredentialFileEntry[] = [];

  for (const c of doctor.credentials) {
    if (!c.content_hash || !c.proof_type) continue;
    const { proof, publicSignals, salt } = await generateProof(c.content_hash);
    entries.push({
      credential_type: c.credential_type,
      content_hash: c.content_hash,
      salt,
      public_signals: publicSignals,
      proof,
      source: c.source ?? "unknown",
      timestamp: c.timestamp ?? new Date().toISOString(),
      valid_until: c.valid_until,
      metadata: c.details ?? {},
      simulated: c.simulated,
    });
  }

  return buildCredentialFile(doctor.registration_number, doctor.name, entries, vkey);
}

export interface CredentialFileVerification {
  holder_id: string;
  holder_name: string;
  total: number;
  verified: number;
  failed: number;
  expired: number;
  results: {
    credential_type: string;
    commitment_valid: boolean;
    proof_valid: boolean;
    not_expired: boolean;
    source: string;
    timestamp: string;
    message: string;
  }[];
}

const CREDENTIAL_TO_REQ: Record<string, string> = {
  ahpra_registration: "REG",
  national_police_check: "NPC",
  wwcc: "WWC",
  professional_indemnity: "PII",
  qualifications: "QUAL",
  specialist_qualification: "QUAL",
  immunisation_record: "IMM",
  identity_verification: "ID",
  recency_of_practice: "RECENCY",
  cpd_statement: "CPD",
  visa_status: "VISA",
  criminal_declaration: "DECL",
};

const LOCAL_STEPS = new Set(["SCOPE", "WEBSEARCH", "CONDUCT", "TRAIN", "PROC"]);

export interface RuleCoverage {
  requirement_id: string;
  requirement_name: string;
  status: "covered" | "gap" | "local" | "review" | "not_applicable";
  credential_type: string | null;
  proof_valid: boolean | null;
  not_expired: boolean | null;
  rule_text: string;
  inherited_from: string;
  evidence: string;
}

export interface CredentialFileForLocation {
  holder_id: string;
  holder_name: string;
  location_id: string;
  location_name: string;
  total_rules: number;
  covered: number;
  gaps: number;
  local_steps: number;
  reviews: number;
  rules: RuleCoverage[];
  proof_verification: CredentialFileVerification;
}

export async function verifyCredentialFileForLocation(
  file: CredentialFile,
  locationId: string,
): Promise<CredentialFileForLocation> {
  const proofVerification = await verifyCredentialFile(file);
  const effectiveRules = await getRulesForLocation(locationId);

  const proofByType = new Map(
    proofVerification.results.map((r) => [r.credential_type, r]),
  );

  const rules: RuleCoverage[] = effectiveRules.map((rule: EffectiveRule) => {
    if (rule.status === "not_found" || rule.status === "context") {
      return {
        requirement_id: rule.requirement_id,
        requirement_name: rule.requirement_name,
        status: "not_applicable" as const,
        credential_type: null,
        proof_valid: null,
        not_expired: null,
        rule_text: rule.rule,
        inherited_from: rule.inherited_from,
        evidence: rule.evidence,
      };
    }

    if (LOCAL_STEPS.has(rule.requirement_id)) {
      return {
        requirement_id: rule.requirement_id,
        requirement_name: rule.requirement_name,
        status: "local" as const,
        credential_type: null,
        proof_valid: null,
        not_expired: null,
        rule_text: rule.rule,
        inherited_from: rule.inherited_from,
        evidence: rule.evidence,
      };
    }

    const matchingCredTypes = Object.entries(CREDENTIAL_TO_REQ)
      .filter(([, reqId]) => reqId === rule.requirement_id)
      .map(([ct]) => ct);

    const matchingProof = matchingCredTypes
      .map((ct) => proofByType.get(ct))
      .find((p) => p !== undefined);

    if (!matchingProof) {
      // No visa credential = citizen/PR, not a gap
      if (rule.requirement_id === "VISA") {
        return {
          requirement_id: rule.requirement_id,
          requirement_name: rule.requirement_name,
          status: "not_applicable" as const,
          credential_type: null,
          proof_valid: null,
          not_expired: null,
          rule_text: rule.rule,
          inherited_from: rule.inherited_from,
          evidence: rule.evidence,
        };
      }
      const status = (rule.status === "conditional" || rule.status === "recommended")
        ? "review" as const
        : "gap" as const;
      return {
        requirement_id: rule.requirement_id,
        requirement_name: rule.requirement_name,
        status,
        credential_type: null,
        proof_valid: null,
        not_expired: null,
        rule_text: rule.rule,
        inherited_from: rule.inherited_from,
        evidence: rule.evidence,
      };
    }

    const isCovered = matchingProof.commitment_valid && matchingProof.proof_valid && matchingProof.not_expired;
    return {
      requirement_id: rule.requirement_id,
      requirement_name: rule.requirement_name,
      status: isCovered ? "covered" as const : "gap" as const,
      credential_type: matchingProof.credential_type,
      proof_valid: matchingProof.proof_valid,
      not_expired: matchingProof.not_expired,
      rule_text: rule.rule,
      inherited_from: rule.inherited_from,
      evidence: rule.evidence,
    };
  });

  return {
    holder_id: file.holder_id,
    holder_name: file.holder_name,
    location_id: locationId,
    location_name: effectiveRules[0]?.inherited_from ?? locationId,
    total_rules: rules.length,
    covered: rules.filter((r) => r.status === "covered").length,
    gaps: rules.filter((r) => r.status === "gap").length,
    local_steps: rules.filter((r) => r.status === "local").length,
    reviews: rules.filter((r) => r.status === "review").length,
    rules,
    proof_verification: proofVerification,
  };
}

export async function verifyCredentialFile(file: CredentialFile): Promise<CredentialFileVerification> {
  const now = new Date();
  const results = await Promise.all(
    file.credentials.map(async (entry) => {
      const commitmentValid = await verifyCommitment(
        entry.content_hash,
        entry.salt,
        entry.public_signals,
      );
      const proofValid = await verifyProof(entry.proof, entry.public_signals);
      const notExpired = entry.valid_until === null || new Date(entry.valid_until) > now;

      const proofAgeDays = Math.floor((now.getTime() - new Date(entry.timestamp).getTime()) / (1000 * 60 * 60 * 24));

      let message = `ZK proof verified ✓ (${proofAgeDays}d old)`;
      if (!commitmentValid) message = "Commitment mismatch — document may have been tampered with";
      else if (!proofValid) message = "ZK proof invalid — proof does not verify";
      else if (!notExpired) message = "Credential has expired";

      return {
        credential_type: entry.credential_type,
        commitment_valid: commitmentValid,
        proof_valid: proofValid,
        not_expired: notExpired,
        proof_age_days: proofAgeDays,
        source: entry.source,
        timestamp: entry.timestamp,
        message,
      };
    }),
  );

  const verified = results.filter((r) => r.commitment_valid && r.proof_valid && r.not_expired).length;
  const failed = results.filter((r) => !r.commitment_valid || !r.proof_valid).length;
  const expired = results.filter((r) => r.commitment_valid && r.proof_valid && !r.not_expired).length;

  return {
    holder_id: file.holder_id,
    holder_name: file.holder_name,
    total: results.length,
    verified,
    failed,
    expired,
    results,
  };
}
