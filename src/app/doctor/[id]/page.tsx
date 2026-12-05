import Link from "next/link";
import { notFound } from "next/navigation";
import { getDoctor, getApplicationsByDoctor, getHospitals } from "@/lib/data/loaders";
import { verifyAll } from "@/lib/proof";
import { CredentialCard } from "@/components/CredentialCard";
import { ApplicationBadge } from "@/components/StatusBadge";
import { GenerateCredentialFile } from "@/components/CredentialFileActions";
import { DocumentUpload } from "@/components/DocumentUpload";

export default async function DoctorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doctor = await getDoctor(id);
  if (!doctor) notFound();

  const { results, allPassed, summary } = verifyAll(doctor.credentials);
  const applications = await getApplicationsByDoctor(doctor.doctor_id);
  const hospitals = await getHospitals();
  const hospitalMap = Object.fromEntries(hospitals.map((h) => [h.hospital_id, h]));

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <Link href="/doctor" className="text-xs text-primary hover:underline">← All doctors</Link>

      <div className="mt-4">
        <h1 className="text-2xl font-semibold">{doctor.name}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {doctor.specialty} · {doctor.college} · {doctor.registration_number}
        </p>
        <p className="text-xs text-gray-400">{doctor.home_town}, {doctor.home_state}</p>
      </div>

      <div className={`mt-6 rounded-lg p-4 ${allPassed ? "bg-emerald-50 border border-emerald-200" : "bg-amber-50 border border-amber-200"}`}>
        <p className="text-sm font-medium">{summary}</p>
        <p className="mt-1 text-xs text-gray-600">{passed}/{total} credentials verified · Proof hashes on file</p>
      </div>

      <div className="mt-6">
        <DocumentUpload doctorId={doctor.doctor_id} />
      </div>

      <div className="mt-4">
        <GenerateCredentialFile doctorId={doctor.doctor_id} />
      </div>

      <h2 className="mt-8 text-lg font-semibold">Credentials</h2>
      <div className="mt-3 space-y-2">
        {doctor.credentials.map((c) => (
          <CredentialCard key={c.credential_type} credential={c} />
        ))}
      </div>

      {applications.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-semibold">Applications</h2>
          <div className="mt-3 space-y-2">
            {applications.map((app) => {
              const hospital = hospitalMap[app.hospital_id];
              return (
                <div key={app.application_id} className="rounded-lg border border-border bg-panel p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{hospital?.name ?? app.hospital_id}</p>
                      <p className="text-xs text-gray-500">{hospital?.town}, {hospital?.state} · Applied {app.applied_date}</p>
                    </div>
                    <ApplicationBadge status={app.status} />
                  </div>
                  <p className="mt-2 text-xs text-gray-500">Scope: {app.scope_requested}</p>
                </div>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
