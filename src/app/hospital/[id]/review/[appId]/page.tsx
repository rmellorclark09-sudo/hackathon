import Link from "next/link";
import { notFound } from "next/navigation";
import { getHospital, getApplications, getDoctor } from "@/lib/data/loaders";
import { verifyAll } from "@/lib/proof";
import { CredentialCard } from "@/components/CredentialCard";
import { ApplicationBadge } from "@/components/StatusBadge";
import { VerifyCredentialFile } from "@/components/CredentialFileActions";
import { RulesCheck } from "@/components/RulesCheck";

export default async function ReviewPage({ params }: { params: Promise<{ id: string; appId: string }> }) {
  const { id, appId } = await params;
  const hospital = await getHospital(id);
  if (!hospital) notFound();

  const allApps = await getApplications();
  const application = allApps.find((a) => a.application_id === appId);
  if (!application) notFound();

  const doctor = await getDoctor(application.doctor_id);
  if (!doctor) notFound();

  const { results, allPassed, summary } = verifyAll(doctor.credentials);
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed);

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <Link href={`/hospital/${id}`} className="text-xs text-primary hover:underline">← Queue</Link>

      <div className="mt-4 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{doctor.name}</h1>
          <p className="text-sm text-gray-500">{doctor.specialty} · {doctor.registration_number}</p>
        </div>
        <ApplicationBadge status={application.status} />
      </div>

      <div className="mt-2 rounded-lg border border-border bg-panel p-4">
        <p className="text-xs text-gray-500">Applying to</p>
        <p className="text-sm font-medium">{hospital.name}</p>
        <p className="mt-1 text-xs text-gray-500">Scope requested: {application.scope_requested}</p>
      </div>

      {/* Verification summary */}
      <div className={`mt-6 rounded-lg p-4 ${allPassed ? "bg-emerald-50 border border-emerald-200" : "bg-amber-50 border border-amber-200"}`}>
        <p className="text-sm font-medium">{summary}</p>
        <p className="mt-1 text-xs text-gray-600">{passed}/{results.length} checks passed</p>
        {failed.length > 0 && (
          <ul className="mt-2 space-y-1">
            {failed.map((f) => (
              <li key={f.credential_type} className="text-xs text-red-700">✕ {f.credential_type}: {f.message}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Location-specific rules check */}
      <div className="mt-6">
        <RulesCheck doctorId={doctor.doctor_id} locationId={hospital.rules_location_id} />
      </div>

      {/* Verify uploaded credential file */}
      <div className="mt-6">
        <VerifyCredentialFile locationId={hospital.rules_location_id} />
      </div>

      {/* Full credential file */}
      <h2 className="mt-8 text-lg font-semibold">Credential file</h2>
      <p className="mt-1 text-xs text-gray-500">Expand any credential to inspect its proof, hash and source.</p>
      <div className="mt-3 space-y-2">
        {doctor.credentials.map((c) => (
          <CredentialCard key={c.credential_type} credential={c} />
        ))}
      </div>

      {/* Scope decision */}
      <div className="mt-8 rounded-lg border-2 border-dashed border-primary/30 bg-blue-50 p-6">
        <h2 className="text-lg font-semibold text-primary">Scope of clinical practice</h2>
        <p className="mt-1 text-sm text-gray-600">
          This is the decision only <strong>{hospital.name}</strong> can make.
          Does this practitioner&apos;s experience, qualifications and your site&apos;s
          capabilities support the requested scope?
        </p>
        <p className="mt-3 text-xs text-gray-500">Scope requested: {application.scope_requested}</p>
        <div className="mt-4 flex gap-3">
          <button className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover" disabled={!allPassed}>
            {allPassed ? "Grant scope" : "Cannot grant — resolve issues first"}
          </button>
          <button className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-gray-50">
            Request more information
          </button>
        </div>
        {!allPassed && <p className="mt-2 text-xs text-red-600">Resolve the {failed.length} issue{failed.length === 1 ? "" : "s"} above before granting scope.</p>}
      </div>
    </main>
  );
}
