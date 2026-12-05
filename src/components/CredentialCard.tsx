"use client";

import { useState } from "react";
import type { CredentialProof } from "@/lib/types";
import { CredentialBadge, SimulatedLabel } from "./StatusBadge";

const typeLabels: Record<string, string> = {
  ahpra_registration: "Ahpra Registration",
  national_police_check: "National Police Check",
  wwcc: "Working With Children Check",
  professional_indemnity: "Professional Indemnity Insurance",
  qualifications: "Primary Medical Qualification",
  specialist_qualification: "Specialist Qualification",
  immunisation_record: "Immunisation Record",
  identity_verification: "Identity Verification",
  recency_of_practice: "Recency of Practice",
  cpd_statement: "CPD Statement",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

export function CredentialCard({ credential }: { credential: CredentialProof }) {
  const [open, setOpen] = useState(false);
  const label = typeLabels[credential.credential_type] ?? credential.credential_type;

  return (
    <div className="rounded-lg border border-border bg-panel">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between p-4 text-left">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{label}</span>
            {credential.simulated && <SimulatedLabel />}
          </div>
          {credential.source && <p className="mt-0.5 text-xs text-gray-500">Source: {credential.source}</p>}
        </div>
        <div className="flex items-center gap-3">
          <CredentialBadge status={credential.status} />
          <span className="text-xs text-gray-400">{open ? "▲" : "▼"}</span>
        </div>
      </button>

      {open && (
        <div className="border-t border-border px-4 pb-4 pt-3 text-xs">
          <div className="grid grid-cols-2 gap-y-2 gap-x-4">
            <div>
              <span className="text-gray-500">Proof type</span>
              <p className="font-mono">{credential.proof_type ?? "—"}</p>
            </div>
            <div>
              <span className="text-gray-500">Verified</span>
              <p>{formatDate(credential.timestamp)}</p>
            </div>
            <div>
              <span className="text-gray-500">Valid until</span>
              <p>{formatDate(credential.valid_until)}</p>
            </div>
            <div>
              <span className="text-gray-500">Hash</span>
              <p className="font-mono truncate" title={credential.content_hash ?? ""}>
                {credential.content_hash ? `${credential.content_hash.slice(0, 16)}…` : "—"}
              </p>
            </div>
          </div>
          {credential.details && (
            <div className="mt-3 rounded bg-gray-50 p-2">
              <span className="text-gray-500">Details</span>
              <pre className="mt-1 whitespace-pre-wrap text-[11px]">{JSON.stringify(credential.details, null, 2)}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
