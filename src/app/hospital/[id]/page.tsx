import Link from "next/link";
import { notFound } from "next/navigation";
import { getHospital, getApplicationsByHospital, getDoctors } from "@/lib/data/loaders";
import { ApplicationBadge } from "@/components/StatusBadge";

export default async function HospitalQueuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const hospital = await getHospital(id);
  if (!hospital) notFound();

  const applications = await getApplicationsByHospital(id);
  const doctors = await getDoctors();
  const doctorMap = Object.fromEntries(doctors.map((d) => [d.doctor_id, d]));

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <Link href="/hospital" className="text-xs text-primary hover:underline">← All organisations</Link>

      <div className="mt-4">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold">{hospital.name}</h1>
          {hospital.entity_type !== "hospital" && (
            <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 uppercase">{hospital.entity_type}</span>
          )}
        </div>
        <p className="text-sm text-gray-500">{hospital.town}, {hospital.state} · {hospital.health_service}</p>
        {hospital.entity_type === "agency" && hospital.placement_locations ? (
          <p className="mt-1 text-xs text-gray-400">
            Places into: {hospital.placement_locations.join(", ")}
          </p>
        ) : (
          <p className="mt-1 text-xs text-gray-400">
            {hospital.beds} beds · {hospital.has_theatre ? "Theatre" : "No theatre"} · {hospital.has_icu ? "ICU" : "No ICU"} · {hospital.has_maternity ? "Maternity" : "No maternity"}
          </p>
        )}
      </div>

      <h2 className="mt-8 text-lg font-semibold">Credentialling queue</h2>
      {applications.length === 0 ? (
        <p className="mt-3 text-sm text-gray-500">No pending applications.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {applications.map((app) => {
            const doctor = doctorMap[app.doctor_id];
            return (
              <Link key={app.application_id} href={`/hospital/${id}/review/${app.application_id}`} className="block rounded-lg border border-border bg-panel p-4 hover:border-primary">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{doctor?.name ?? app.doctor_id}</p>
                    <p className="text-xs text-gray-500">{doctor?.specialty} · Applied {app.applied_date}</p>
                  </div>
                  <ApplicationBadge status={app.status} />
                </div>
                <p className="mt-2 text-xs text-gray-500">Scope: {app.scope_requested}</p>
                {app.notes && <p className="mt-1 text-xs text-gray-400">{app.notes}</p>}
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
