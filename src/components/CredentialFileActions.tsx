"use client";

import { useState } from "react";
import { SimulatedLabel } from "./StatusBadge";

export function GenerateCredentialFile({ doctorId }: { doctorId: string }) {
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState(false);

  async function handleGenerate() {
    setLoading(true);
    try {
      const res = await fetch(`/api/credential-file?doctor=${doctorId}`);
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `credential-file-${doctorId}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setGenerated(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-panel p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Portable credential file</p>
          <p className="mt-0.5 text-xs text-gray-500">
            Generate a ZK-proof-backed credential file any hospital can verify independently.
          </p>
        </div>
        <SimulatedLabel />
      </div>
      <button
        onClick={handleGenerate}
        disabled={loading}
        className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
      >
        {loading ? "Generating proofs…" : generated ? "Re-generate & download" : "Generate & download"}
      </button>
      {generated && (
        <p className="mt-2 text-xs text-emerald-600">
          Credential file downloaded. Share it with any hospital for fast onboarding.
        </p>
      )}
    </div>
  );
}

interface RuleCoverage {
  requirement_id: string;
  requirement_name: string;
  status: "covered" | "gap" | "local" | "review" | "not_applicable";
  credential_type: string | null;
  proof_valid: boolean | null;
  not_expired: boolean | null;
  rule_text: string;
  inherited_from: string;
}

interface LocationResult {
  holder_name: string;
  location_id: string;
  total_rules: number;
  covered: number;
  gaps: number;
  local_steps: number;
  reviews: number;
  rules: RuleCoverage[];
}

interface BasicResult {
  holder_name: string;
  total: number;
  verified: number;
  failed: number;
  expired: number;
  results: { credential_type: string; commitment_valid: boolean; proof_valid: boolean; not_expired: boolean; message: string }[];
}

const statusIcons: Record<string, { icon: string; color: string }> = {
  covered: { icon: "✓", color: "text-emerald-600" },
  gap: { icon: "✕", color: "text-red-600" },
  review: { icon: "?", color: "text-amber-600" },
  local: { icon: "◎", color: "text-blue-600" },
  not_applicable: { icon: "—", color: "text-gray-400" },
};

export function VerifyCredentialFile({ locationId }: { locationId?: string }) {
  const [locationResult, setLocationResult] = useState<LocationResult | null>(null);
  const [basicResult, setBasicResult] = useState<BasicResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    setLocationResult(null);
    setBasicResult(null);
    try {
      const text = await file.text();
      const credentialFile = JSON.parse(text);
      const url = locationId
        ? `/api/credential-file/verify?location=${locationId}`
        : "/api/credential-file/verify";
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentialFile),
      });
      if (!res.ok) {
        setError("Invalid credential file format");
        return;
      }
      const data = await res.json();
      if (data.rules) {
        setLocationResult(data);
      } else {
        setBasicResult(data);
      }
    } catch {
      setError("Failed to read file");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-panel p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Verify credential file</p>
          <p className="mt-0.5 text-xs text-gray-500">
            {locationId
              ? "Upload a credential file to check proofs against this location’s rules."
              : "Upload a credential file to verify all proofs and check expiry."}
          </p>
        </div>
        <SimulatedLabel />
      </div>
      <label className="mt-3 inline-block cursor-pointer rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-blue-50">
        {loading ? "Verifying…" : "Upload credential file"}
        <input type="file" accept=".json" onChange={handleFile} className="hidden" />
      </label>

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

      {locationResult && (
        <div className="mt-4">
          <p className="text-sm font-medium">{locationResult.holder_name}</p>
          <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
            <div className="rounded bg-emerald-50 p-1.5">
              <p className="text-base font-semibold text-emerald-700">{locationResult.covered}</p>
              <p className="text-emerald-600">Covered</p>
            </div>
            <div className="rounded bg-red-50 p-1.5">
              <p className="text-base font-semibold text-red-700">{locationResult.gaps}</p>
              <p className="text-red-600">Gaps</p>
            </div>
            <div className="rounded bg-amber-50 p-1.5">
              <p className="text-base font-semibold text-amber-700">{locationResult.reviews}</p>
              <p className="text-amber-600">Review</p>
            </div>
            <div className="rounded bg-blue-50 p-1.5">
              <p className="text-base font-semibold text-blue-700">{locationResult.local_steps}</p>
              <p className="text-blue-600">Local</p>
            </div>
          </div>
          <div className="mt-3 space-y-1">
            {locationResult.rules.map((r) => {
              const cfg = statusIcons[r.status];
              return (
                <div key={r.requirement_id} className="flex items-center gap-2 rounded bg-gray-50 px-3 py-1.5 text-xs">
                  <span className={`font-mono font-bold ${cfg.color}`}>{cfg.icon}</span>
                  <span className="flex-1">{r.requirement_name}</span>
                  {r.proof_valid !== null && (
                    <span className={r.proof_valid ? "text-emerald-600" : "text-red-600"}>
                      {r.proof_valid ? "proof ✓" : "proof ✕"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {basicResult && (
        <div className="mt-4">
          <p className="text-sm font-medium">{basicResult.holder_name}</p>
          <div className="mt-2 flex gap-4 text-xs">
            <span className="text-emerald-600">{basicResult.verified} verified</span>
            {basicResult.failed > 0 && <span className="text-red-600">{basicResult.failed} failed</span>}
            {basicResult.expired > 0 && <span className="text-orange-600">{basicResult.expired} expired</span>}
            <span className="text-gray-500">{basicResult.total} total</span>
          </div>
          <div className="mt-3 space-y-1">
            {basicResult.results.map((r) => (
              <div key={r.credential_type} className="flex items-center justify-between rounded bg-gray-50 px-3 py-1.5 text-xs">
                <span>{r.credential_type.replace(/_/g, " ")}</span>
                <span className={r.commitment_valid && r.proof_valid && r.not_expired ? "text-emerald-600" : "text-red-600"}>
                  {r.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
