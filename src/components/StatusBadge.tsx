import type { CredentialStatus, ApplicationStatus } from "@/lib/types";

const credentialColors: Record<CredentialStatus, { bg: string; text: string; label: string }> = {
  verified: { bg: "bg-emerald-100", text: "text-emerald-800", label: "Verified" },
  verified_with_conditions: { bg: "bg-amber-100", text: "text-amber-800", label: "Conditions" },
  expiring_soon: { bg: "bg-orange-100", text: "text-orange-800", label: "Expiring soon" },
  expired: { bg: "bg-red-100", text: "text-red-800", label: "Expired" },
  suspended: { bg: "bg-red-100", text: "text-red-800", label: "Suspended" },
  not_submitted: { bg: "bg-gray-100", text: "text-gray-600", label: "Not submitted" },
  not_applicable: { bg: "bg-gray-100", text: "text-gray-500", label: "N/A" },
};

const appColors: Record<ApplicationStatus, { bg: string; text: string; label: string }> = {
  ready_for_review: { bg: "bg-emerald-100", text: "text-emerald-800", label: "Ready for review" },
  action_required: { bg: "bg-amber-100", text: "text-amber-800", label: "Action required" },
  blocked: { bg: "bg-red-100", text: "text-red-800", label: "Blocked" },
  rejected: { bg: "bg-red-100", text: "text-red-800", label: "Rejected" },
  approved: { bg: "bg-blue-100", text: "text-blue-800", label: "Approved" },
};

export function CredentialBadge({ status }: { status: CredentialStatus }) {
  const s = credentialColors[status];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}>{s.label}</span>;
}

export function ApplicationBadge({ status }: { status: ApplicationStatus }) {
  const s = appColors[status];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}>{s.label}</span>;
}

export function SimulatedLabel() {
  return (
    <span className="inline-block rounded border border-dashed border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-amber-700 uppercase">
      Simulated
    </span>
  );
}
