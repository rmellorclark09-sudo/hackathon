import { NextResponse } from "next/server";
import {
  getDoctors,
  getDoctor,
  getApplicationsByDoctor,
} from "@/lib/data/loaders";
import type { CredentialProof, Doctor } from "@/lib/types";

const typeLabels: Record<string, string> = {
  ahpra_registration: "Medical registration",
  qualifications: "Primary medical qualification",
  specialist_qualification: "Specialist qualification",
  professional_indemnity: "Professional indemnity insurance",
  national_police_check: "National police check",
  wwcc: "Working with children check",
  immunisation_record: "Immunisation record",
  cpd_statement: "CPD statement",
  recency_of_practice: "Recency of practice",
  criminal_declaration: "Criminal history declaration",
};

function toneFromStatus(
  status: string,
): "good" | "attention" | "pending" | "info" {
  switch (status) {
    case "verified":
      return "good";
    case "verified_with_conditions":
      return "attention";
    case "expiring_soon":
      return "attention";
    case "expired":
    case "suspended":
      return "attention";
    case "not_submitted":
      return "pending";
    default:
      return "info";
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case "verified":
      return "Simulated check";
    case "verified_with_conditions":
      return "Verified with conditions";
    case "expiring_soon":
      return "Expiring soon";
    case "expired":
      return "Expired";
    case "suspended":
      return "Suspended";
    case "not_submitted":
      return "Awaiting submission";
    default:
      return status.replace(/_/g, " ");
  }
}

function credentialValue(c: CredentialProof, doctor: Doctor): string {
  const details = c.details as Record<string, unknown> | null;
  switch (c.credential_type) {
    case "ahpra_registration":
      return `${doctor.registration_number} · ${(details?.registration_type as string) || "General registration"}`;
    case "qualifications":
      return `${(details?.degree as string) || "MBBS"} · ${c.source || "University"} · ${(details?.year as number) || ""}`;
    case "specialist_qualification":
      return `${(details?.qualification as string) || "Fellowship"} · ${c.source || ""}`;
    case "professional_indemnity":
      return `${c.source || "Insurer"} · Cover to ${c.valid_until || "unknown"}`;
    case "national_police_check":
      return `${(details?.result as string) || "Result pending"} · ${c.source || ""}`;
    case "wwcc":
      return `${(details?.card_type as string) || "WWCC"} · ${(details?.clearance as string) || "pending"}`;
    case "immunisation_record":
      return `${(details?.status as string) || "Record"} · ${c.source || ""}`;
    case "cpd_statement":
      return `${(details?.hours as number) || ""} hours · ${(details?.period as string) || ""}`;
    case "recency_of_practice":
      return `${(details?.status as string) || "Current"} · ${(details?.detail as string) || ""}`;
    default:
      return c.source || c.credential_type.replace(/_/g, " ");
  }
}

function mapCredential(c: CredentialProof, doctor: Doctor) {
  const ts = c.timestamp ? new Date(c.timestamp) : null;
  return {
    id: c.credential_type,
    title: typeLabels[c.credential_type] || c.credential_type.replace(/_/g, " "),
    type: statusLabel(c.status),
    value: credentialValue(c, doctor),
    source: `${c.source || "Unknown"} — simulated check`,
    checked: ts
      ? `Checked ${ts.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}`
      : "Not yet checked",
    evidence: `Synthetic evidence for ${typeLabels[c.credential_type] || c.credential_type}. This is not a real record.`,
    tone: toneFromStatus(c.status),
    status: c.status,
    validUntil: c.valid_until,
    contentHash: c.content_hash,
    proofType: c.proof_type,
    hasDocument: false, // set by caller
    simulated: c.simulated,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const doctorId = searchParams.get("doctor");

  if (!doctorId) {
    const allDoctors = await getDoctors();
    return NextResponse.json({
      doctors: allDoctors.map((d) => ({
        id: d.doctor_id,
        name: d.name,
        specialty: d.specialty,
      })),
    });
  }

  const doctor = await getDoctor(doctorId);
  if (!doctor) {
    return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
  }

  const docTypes = [
    "ahpra_registration",
    "qualifications",
    "professional_indemnity",
    "national_police_check",
    "wwcc",
    "immunisation_record",
    "cpd_statement",
  ];

  const credentials = doctor.credentials.map((c) => {
    const mapped = mapCredential(c, doctor);
    mapped.hasDocument = docTypes.includes(c.credential_type);
    return mapped;
  });

  const applications = await getApplicationsByDoctor(doctorId);

  return NextResponse.json({
    doctor: {
      id: doctor.doctor_id,
      name: doctor.name,
      initials: doctor.name
        .replace(/^Dr\s+/, "")
        .split(" ")
        .map((w: string) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2),
      specialty: doctor.specialty,
      registrationNumber: doctor.registration_number,
    },
    credentials,
    applications: applications.map((a) => ({
      id: a.application_id,
      hospitalId: a.hospital_id,
      status: a.status,
      scope: a.scope_requested,
      notes: a.notes,
      appliedDate: a.applied_date,
      credentialMatch: a.credential_match,
    })),
  });
}
