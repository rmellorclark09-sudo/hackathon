export type ProofType = "zk_http" | "pdf_signature" | "hash_only";

export type CredentialStatus =
  | "verified"
  | "verified_with_conditions"
  | "expiring_soon"
  | "expired"
  | "suspended"
  | "not_submitted"
  | "not_applicable";

export type ApplicationStatus =
  | "ready_for_review"
  | "action_required"
  | "blocked"
  | "rejected"
  | "approved";

export interface CredentialProof {
  credential_type: string;
  status: CredentialStatus;
  proof_type: ProofType | null;
  content_hash: string | null;
  source: string | null;
  timestamp: string | null;
  valid_until: string | null;
  details: Record<string, unknown> | null;
  simulated: boolean;
}

export interface Doctor {
  doctor_id: string;
  registration_number: string;
  name: string;
  specialty: string;
  college: string;
  home_state: string;
  home_town: string;
  scenario: string;
  credentials: CredentialProof[];
}

export type EntityType = "hospital" | "clinic" | "agency";

export interface Hospital {
  hospital_id: string;
  name: string;
  entity_type: EntityType;
  town: string;
  state: string;
  postcode: string;
  health_service: string;
  health_service_id: string;
  remoteness: string;
  beds: number;
  has_theatre: boolean;
  has_icu: boolean;
  has_maternity: boolean;
  staffing_level: string;
  credentialling_contact: string;
  credentialling_email: string;
  rules_location_id: string;
  // Agencies place into multiple locations
  placement_locations?: string[];
}

export interface Application {
  application_id: string;
  doctor_id: string;
  hospital_id: string;
  applied_date: string;
  status: ApplicationStatus;
  credential_match: string;
  scope_requested: string;
  notes: string;
}

export interface CredentialRequirement {
  credential_type: string;
  display_name: string;
  description: string;
  required_for: string;
  source: string;
  verification_method: ProofType;
  validity_period_days: number | null;
  auto_verifiable: boolean;
}

export interface VerificationResult {
  credential_type: string;
  passed: boolean;
  checks: {
    has_proof: boolean;
    not_expired: boolean;
    timestamp_recent: boolean;
    hash_present: boolean;
  };
  message: string;
}
