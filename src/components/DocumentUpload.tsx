"use client";

import { useState } from "react";
import { SimulatedLabel } from "./StatusBadge";

interface UploadResult {
  credential_type: string;
  filename: string;
  content_hash: string;
  uploaded_at: string;
}

export function DocumentUpload({ doctorId }: { doctorId: string }) {
  const [uploads, setUploads] = useState<UploadResult[]>([]);
  const [loading, setLoading] = useState(false);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files?.length) return;
    setLoading(true);

    for (const file of Array.from(files)) {
      const credType = inferCredentialType(file.name);
      const form = new FormData();
      form.append("file", file);
      form.append("credential_type", credType);
      form.append("doctor_id", doctorId);

      const res = await fetch("/api/upload", { method: "POST", body: form });
      if (res.ok) {
        const data = await res.json();
        setUploads((prev) => [...prev, data]);
      }
    }
    setLoading(false);
    e.target.value = "";
  }

  return (
    <div className="rounded-lg border border-border bg-panel p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Upload credentials</p>
          <p className="mt-0.5 text-xs text-gray-500">
            Upload PDFs of your credentials. Each document is hashed (SHA-256) and a ZK proof is generated.
          </p>
        </div>
        <SimulatedLabel />
      </div>
      <label className="mt-3 inline-block cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50">
        {loading ? "Uploading…" : "Upload documents"}
        <input type="file" accept=".pdf" multiple onChange={handleUpload} className="hidden" />
      </label>

      {uploads.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-medium text-gray-500">{uploads.length} document{uploads.length === 1 ? "" : "s"} hashed</p>
          {uploads.map((u, i) => (
            <div key={i} className="rounded bg-gray-50 px-3 py-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium">{u.credential_type.replace(/_/g, " ")}</span>
                <span className="text-emerald-600">SHA-256 ✓</span>
              </div>
              <p className="mt-1 font-mono text-[10px] text-gray-400 break-all">{u.content_hash}</p>
              <p className="mt-0.5 text-gray-400">{u.filename}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function inferCredentialType(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.includes("ahpra") || lower.includes("registration")) return "ahpra_registration";
  if (lower.includes("police") || lower.includes("npc")) return "national_police_check";
  if (lower.includes("wwc") || lower.includes("children")) return "wwcc";
  if (lower.includes("indemnity") || lower.includes("insurance") || lower.includes("pii")) return "professional_indemnity";
  if (lower.includes("qualification") || lower.includes("fellowship") || lower.includes("degree")) return "qualifications";
  if (lower.includes("immunis") || lower.includes("vaccin")) return "immunisation_record";
  if (lower.includes("cpd")) return "cpd_statement";
  if (lower.includes("identity") || lower.includes("passport") || lower.includes("licence")) return "identity_verification";
  return "other";
}
