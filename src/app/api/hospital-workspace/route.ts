import { NextRequest, NextResponse } from "next/server";
import { getDoctors, getHospitals, getApplications } from "@/lib/data/loaders";
import type { Application, Doctor, CredentialProof, Hospital } from "@/lib/types";

type CaseStatus = "Ready for review" | "In local review" | "Awaiting doctor" | "Decisions recorded";
type CheckState = "Simulated source match" | "Awaiting reviewer check" | "Awaiting applicant";

const STATUS_MAP: Record<string, CaseStatus> = {
  ready_for_review: "Ready for review",
  action_required: "In local review",
  blocked: "Awaiting doctor",
  approved: "Decisions recorded",
  rejected: "Decisions recorded",
};

const CREDENTIAL_TITLES: Record<string, string> = {
  ahpra_registration: "Medical registration",
  national_police_check: "National police check",
  wwcc: "Working with Children Check",
  professional_indemnity: "Professional indemnity",
  qualifications: "Primary qualification",
  specialist_qualification: "Specialist qualification",
  immunisation_record: "Immunisation record",
  cpd_statement: "CPD statement",
  recency_of_practice: "Recency of practice",
};

function credentialToCheckState(cred: CredentialProof): CheckState {
  if (cred.status === "not_submitted") return "Awaiting applicant";
  if (cred.status === "expired" || cred.status === "expiring_soon") return "Awaiting reviewer check";
  return "Simulated source match";
}

function credentialToFacts(cred: CredentialProof, doctor: Doctor) {
  const facts: { label: string; value: string; highlight?: boolean }[] = [];
  const d = cred.details ?? {};

  switch (cred.credential_type) {
    case "ahpra_registration":
      facts.push({ label: "Registration type", value: String(d.registration_type ?? "General") });
      facts.push({ label: "Registration number", value: doctor.registration_number.replace(/(.{6}).*(.{4})/, "$1•••$2"), highlight: true });
      facts.push({ label: "Conditions shown", value: String(d.conditions ?? "None") });
      break;
    case "qualifications":
      facts.push({ label: "Qualification", value: String(d.degree ?? "Medical degree"), highlight: true });
      facts.push({ label: "Awarding institution", value: cred.source ?? "Unknown" });
      facts.push({ label: "Holder", value: doctor.name });
      break;
    case "professional_indemnity":
      facts.push({ label: "Insurer", value: cred.source ?? "Medical indemnity insurer" });
      facts.push({ label: "Insured doctor", value: doctor.name });
      facts.push({ label: "Cover end date", value: cred.valid_until ?? "Unknown", highlight: cred.status === "expired" });
      break;
    default:
      facts.push({ label: "Source", value: cred.source ?? "Unknown" });
      facts.push({ label: "Holder", value: doctor.name });
      if (cred.valid_until) facts.push({ label: "Valid until", value: cred.valid_until });
      break;
  }
  return facts;
}

function nextActionForApp(app: Application): string {
  switch (app.status) {
    case "ready_for_review": return "Review credential file";
    case "action_required": return "Complete outstanding items";
    case "blocked": return "Waiting on doctor";
    case "approved": return "Decision complete";
    case "rejected": return "Application rejected";
    default: return "Review";
  }
}

function buildCase(app: Application, doctor: Doctor, hospital: Hospital) {
  const names = doctor.name.split(" ");
  const initials = names.map((n) => n.replace(/^Dr\s*/i, "")).filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  const checkState = credentialToCheckState;

  const evidence = doctor.credentials
    .filter((c) => c.credential_type !== "recency_of_practice" && c.credential_type !== "specialist_qualification")
    .slice(0, 3)
    .map((cred) => ({
      id: cred.credential_type,
      title: CREDENTIAL_TITLES[cred.credential_type] ?? cred.credential_type.replace(/_/g, " "),
      facts: credentialToFacts(cred, doctor),
      source: cred.simulated ? `Synthetic ${cred.source} record` : (cred.source ?? "Unknown"),
      method: cred.simulated ? `Compared with simulated ${cred.source} register` : `Verified against ${cred.source}`,
      applicantState: "Reused by applicant" as const,
      checkState: checkState(cred),
      checkedBy: cred.status === "verified" ? "Credos simulated check" : undefined,
      checkedAt: cred.status === "verified" && cred.timestamp ? new Date(cred.timestamp).toLocaleString("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : undefined,
      nextAction: checkState(cred) === "Awaiting applicant" ? "Wait for applicant to provide document" : checkState(cred) === "Awaiting reviewer check" ? "Review required" : "No reviewer action required",
    }));

  const startDate = new Date(app.applied_date);
  startDate.setDate(startDate.getDate() + 10);

  return {
    id: app.application_id,
    doctorId: doctor.doctor_id,
    initials,
    name: doctor.name,
    role: doctor.specialty,
    startDate: startDate.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }),
    startOrder: startDate.getDate(),
    facility: hospital.name,
    agency: undefined,
    status: STATUS_MAP[app.status] ?? "Ready for review",
    nextAction: nextActionForApp(app),
    evidence,
    scope: app.scope_requested.split(/[,·—–]/).map((s) => s.trim()).filter(Boolean),
    decision: app.status === "approved" ? Object.fromEntries(app.scope_requested.split(/[,·—–]/).map((s) => s.trim()).filter(Boolean).map((s) => [s, "Approve"])) : {},
    allCredentials: doctor.credentials.map((cred) => ({
      credential_type: cred.credential_type,
      title: CREDENTIAL_TITLES[cred.credential_type] ?? cred.credential_type.replace(/_/g, " "),
      status: cred.status,
      source: cred.source,
      valid_until: cred.valid_until,
      has_pdf: true,
    })),
  };
}

export async function GET(request: NextRequest) {
  const hospitalId = request.nextUrl.searchParams.get("hospital");
  if (!hospitalId) {
    const hospitals = await getHospitals();
    return NextResponse.json({ hospitals: hospitals.map((h) => ({ id: h.hospital_id, name: h.name, town: h.town, state: h.state, entity_type: h.entity_type })) });
  }

  const [hospitals, doctors, applications] = await Promise.all([getHospitals(), getDoctors(), getApplications()]);
  const hospital = hospitals.find((h) => h.hospital_id === hospitalId);
  if (!hospital) return NextResponse.json({ error: "Hospital not found" }, { status: 404 });

  const hospitalApps = applications.filter((a) => a.hospital_id === hospitalId);
  const cases = hospitalApps.map((app) => {
    const doctor = doctors.find((d) => d.doctor_id === app.doctor_id);
    if (!doctor) return null;
    return buildCase(app, doctor, hospital);
  }).filter(Boolean);

  return NextResponse.json({
    hospital: { id: hospital.hospital_id, name: hospital.name, town: hospital.town, state: hospital.state },
    cases,
  });
}
