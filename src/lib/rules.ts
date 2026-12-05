import { readFile } from "fs/promises";
import path from "path";

const dataDir = path.join(process.cwd(), "data", "requirements");

interface Location {
  location_id: string;
  parent_id: string;
  level: string;
  jurisdiction: string;
  name: string;
  rural_note: string;
  committee: string;
  list_evidence: string;
}

interface Requirement {
  requirement_id: string;
  name: string;
  category: string;
  tier: string;
  source_of_truth: string;
  verify_once: string;
  description: string;
}

export interface Rule {
  rule_id: string;
  location_id: string;
  requirement_id: string;
  status: string;
  applies_to: string;
  applies_group: string;
  rule: string;
  params: Record<string, unknown>;
  source: string;
  source_url: string;
  evidence: string;
  note: string;
}

interface Locality {
  locality: string;
  state: string;
  postcode: string;
  lat: number;
  lng: number;
  mmm_2019: string;
  location_id: string;
  nearest_hospital_town: string;
  distance_km: string;
  confidence: string;
}

interface RequirementsData {
  locations: Location[];
  requirements: Requirement[];
  rules: Rule[];
}

export interface EffectiveRule extends Rule {
  requirement_name: string;
  inherited_from: string;
}

export interface LocationInfo {
  location_id: string;
  name: string;
  level: string;
  jurisdiction: string;
  chain: string[];
}

export interface RuleCheckResult {
  requirement_id: string;
  requirement_name: string;
  rule: EffectiveRule;
  status: "pass" | "gap" | "review" | "local" | "not_applicable";
  message: string;
}

export interface LocationCheck {
  location: LocationInfo;
  doctor_name: string;
  total_rules: number;
  passed: number;
  gaps: number;
  reviews: number;
  local_steps: number;
  results: RuleCheckResult[];
}

let _data: RequirementsData | null = null;
let _localities: Locality[] | null = null;
let _locMap: Map<string, Location> | null = null;
let _reqMap: Map<string, Requirement> | null = null;

async function loadData(): Promise<RequirementsData> {
  if (_data) return _data;
  const raw = await readFile(path.join(dataDir, "credos_requirements.json"), "utf-8");
  _data = JSON.parse(raw) as RequirementsData;
  _locMap = new Map(_data.locations.map((l) => [l.location_id, l]));
  _reqMap = new Map(_data.requirements.map((r) => [r.requirement_id, r]));
  return _data;
}

async function loadLocalities(): Promise<Locality[]> {
  if (_localities) return _localities;
  const raw = await readFile(path.join(dataDir, "localities.csv"), "utf-8");
  const lines = raw.trim().split("\n");
  const headers = lines[0].split(",");
  _localities = lines.slice(1).map((line) => {
    const vals = line.split(",");
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => (obj[h] = vals[i] ?? ""));
    return {
      ...obj,
      lat: parseFloat(obj.lat),
      lng: parseFloat(obj.lng),
    } as unknown as Locality;
  });
  return _localities;
}

function getChain(locId: string): string[] {
  const chain: string[] = [];
  let current = locId;
  while (current) {
    chain.push(current);
    const loc = _locMap?.get(current);
    current = loc?.parent_id ?? "";
  }
  return chain;
}

const LOCAL_STEPS = new Set(["SCOPE", "WEBSEARCH", "CONDUCT", "TRAIN", "PROC"]);

function getEffectiveRules(locationId: string, rules: Rule[]): EffectiveRule[] {
  const chain = getChain(locationId);
  const byReq = new Map<string, EffectiveRule>();

  // Walk from national (last) to most specific (first) — specific overrides general
  for (const locId of [...chain].reverse()) {
    for (const r of rules) {
      if (r.location_id === locId) {
        byReq.set(r.requirement_id, {
          ...r,
          requirement_name: _reqMap?.get(r.requirement_id)?.name ?? r.requirement_id,
          inherited_from: locId,
        });
      }
    }
  }
  return [...byReq.values()];
}

// Map our credential types to requirement IDs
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

interface DoctorFacts {
  credentials: { credential_type: string; status: string; valid_until: string | null; timestamp: string | null }[];
}

function checkRule(rule: EffectiveRule, doctor: DoctorFacts): RuleCheckResult {
  if (rule.status === "not_found" || rule.status === "context") {
    return { requirement_id: rule.requirement_id, requirement_name: rule.requirement_name, rule, status: "not_applicable", message: "No specific rule found" };
  }

  if (LOCAL_STEPS.has(rule.requirement_id)) {
    return { requirement_id: rule.requirement_id, requirement_name: rule.requirement_name, rule, status: "local", message: "Local step — decided by the hospital" };
  }

  // Find matching credentials
  const matchingCredTypes = Object.entries(CREDENTIAL_TO_REQ)
    .filter(([, reqId]) => reqId === rule.requirement_id)
    .map(([credType]) => credType);

  const matchingCreds = doctor.credentials.filter((c) => matchingCredTypes.includes(c.credential_type));

  if (matchingCreds.length === 0) {
    // VISA: no visa credential means citizen/PR — not applicable, not a gap
    if (rule.requirement_id === "VISA") {
      return { requirement_id: rule.requirement_id, requirement_name: rule.requirement_name, rule, status: "not_applicable" as const, message: "No visa on file — citizen or permanent resident" };
    }
    if (rule.status === "conditional" || rule.status === "recommended") {
      return { requirement_id: rule.requirement_id, requirement_name: rule.requirement_name, rule, status: "review", message: "No credential on file — may need manual review" };
    }
    return { requirement_id: rule.requirement_id, requirement_name: rule.requirement_name, rule, status: "gap", message: "Required credential not on file" };
  }

  const cred = matchingCreds[0];
  const r = { requirement_id: rule.requirement_id, requirement_name: rule.requirement_name, rule };

  if (cred.status === "suspended") {
    return { ...r, status: "gap" as const, message: "Credential suspended" };
  }
  if (cred.status === "expired") {
    return { ...r, status: "gap" as const, message: "Credential expired — renewal required" };
  }
  if (cred.status === "not_submitted") {
    return { ...r, status: "gap" as const, message: "Not yet submitted" };
  }
  if (cred.valid_until && new Date(cred.valid_until) < new Date()) {
    return { ...r, status: "gap" as const, message: "Credential has expired" };
  }

  // Check freshness against max_age_days if rule specifies it
  const maxAge = rule.params?.max_age_days as number | undefined;
  if (maxAge && cred.timestamp) {
    const proofAge = Math.floor((Date.now() - new Date(cred.timestamp).getTime()) / (1000 * 60 * 60 * 24));
    if (proofAge > maxAge) {
      return { ...r, status: "gap" as const, message: `Proof is ${proofAge} days old — this location requires within ${maxAge} days` };
    }
  }

  if (cred.status === "verified_with_conditions") {
    return { ...r, status: "review" as const, message: "Verified with conditions — review against rule" };
  }

  return { ...r, status: "pass" as const, message: "Credential verified and current" };
}

export async function getLocations(): Promise<Location[]> {
  const data = await loadData();
  return data.locations;
}

export async function getRequirements(): Promise<Requirement[]> {
  const data = await loadData();
  return data.requirements;
}

export async function getRulesForLocation(locationId: string): Promise<EffectiveRule[]> {
  const data = await loadData();
  return getEffectiveRules(locationId, data.rules);
}

export async function checkDoctorAtLocation(
  locationId: string,
  doctor: DoctorFacts & { name: string },
): Promise<LocationCheck> {
  const data = await loadData();
  const loc = _locMap?.get(locationId);
  if (!loc) throw new Error(`Unknown location: ${locationId}`);

  const chain = getChain(locationId);
  const effective = getEffectiveRules(locationId, data.rules);
  const results = effective.map((r) => checkRule(r, doctor));

  return {
    location: {
      location_id: locationId,
      name: loc.name,
      level: loc.level,
      jurisdiction: loc.jurisdiction,
      chain,
    },
    doctor_name: doctor.name,
    total_rules: results.length,
    passed: results.filter((r) => r.status === "pass").length,
    gaps: results.filter((r) => r.status === "gap").length,
    reviews: results.filter((r) => r.status === "review").length,
    local_steps: results.filter((r) => r.status === "local").length,
    results,
  };
}

export async function locateByPostcode(postcode: string): Promise<LocationInfo | null> {
  await loadData();
  const localities = await loadLocalities();
  const match = localities.find((l) => l.postcode === postcode);
  if (!match) return null;
  const loc = _locMap?.get(match.location_id);
  if (!loc) return null;
  return {
    location_id: match.location_id,
    name: loc.name,
    level: loc.level,
    jurisdiction: loc.jurisdiction,
    chain: getChain(match.location_id),
  };
}

export async function locateByName(query: string): Promise<LocationInfo | null> {
  await loadData();
  const localities = await loadLocalities();
  const q = query.toLowerCase();
  const match = localities.find((l) => l.locality.toLowerCase().includes(q));
  if (!match) return null;
  const loc = _locMap?.get(match.location_id);
  if (!loc) return null;
  return {
    location_id: match.location_id,
    name: loc.name,
    level: loc.level,
    jurisdiction: loc.jurisdiction,
    chain: getChain(match.location_id),
  };
}
