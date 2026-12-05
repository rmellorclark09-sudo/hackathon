import Link from "next/link";
import { getDoctors } from "@/lib/data/loaders";
import { verifyAll } from "@/lib/proof";

export default async function DoctorListPage() {
  const doctors = await getDoctors();

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <Link href="/" className="text-xs text-primary hover:underline">← Back</Link>
      <h1 className="mt-4 text-2xl font-semibold">Doctor view</h1>
      <p className="mt-1 text-sm text-gray-500">Select a profile to view credentials and proofs.</p>

      <div className="mt-6 space-y-3">
        {doctors.map((d) => {
          const { allPassed, summary } = verifyAll(d.credentials);
          return (
            <Link key={d.doctor_id} href={`/doctor/${d.doctor_id}`} className="block rounded-lg border border-border bg-panel p-4 hover:border-primary">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{d.name}</p>
                  <p className="text-xs text-gray-500">{d.specialty} · {d.college} · {d.home_town}, {d.home_state}</p>
                </div>
                <span className={`inline-block h-3 w-3 rounded-full ${allPassed ? "bg-emerald-500" : "bg-amber-500"}`} title={summary} />
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
