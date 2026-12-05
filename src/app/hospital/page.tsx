import Link from "next/link";
import { getHospitals, getApplications } from "@/lib/data/loaders";

export default async function HospitalListPage() {
  const hospitals = await getHospitals();
  const allApps = await getApplications();

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <Link href="/" className="text-xs text-primary hover:underline">← Back</Link>
      <h1 className="mt-4 text-2xl font-semibold">Hospital view</h1>
      <p className="mt-1 text-sm text-gray-500">Select a hospital to view the credentialling queue.</p>

      <div className="mt-6 space-y-3">
        {hospitals.map((h) => {
          const appCount = allApps.filter((a) => a.hospital_id === h.hospital_id).length;
          return (
            <Link key={h.hospital_id} href={`/hospital/${h.hospital_id}`} className="block rounded-lg border border-border bg-panel p-4 hover:border-primary">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{h.name}</p>
                  <p className="text-xs text-gray-500">{h.town}, {h.state} · {h.health_service}</p>
                </div>
                {appCount > 0 && (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-medium text-white">
                    {appCount}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
