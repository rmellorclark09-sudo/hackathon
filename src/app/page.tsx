import Link from "next/link";

const views = [
  { href: "/partner", title: "Partner (doctor)", blurb: "Mobile credential wallet — share evidence, respond to hospital requests, manage placements." },
  { href: "/doctor", title: "Doctor profiles", blurb: "Browse doctor profiles with credential status and ZK proof generation." },
  { href: "/hospital", title: "Hospital / Agency", blurb: "Queue, credential file, source check, and the local scope decision." },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <img src="/credos-logo.png" alt="Credos" className="h-10" />
      <p className="mt-3 text-sm text-gray-500">Verify once, decide locally.</p>
      <div className="mt-8 space-y-4">
        {views.map((v) => (
          <Link key={v.href} href={v.href} className="block rounded-lg border border-border bg-panel p-4 hover:border-primary">
            <h2 className="text-lg font-medium text-primary">{v.title}</h2>
            <p className="mt-1 text-sm">{v.blurb}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
