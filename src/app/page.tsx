import Link from "next/link";

const views = [
  { href: "/doctor", title: "Doctor view", blurb: "One profile, every credential with its source and when it was last checked." },
  { href: "/hospital", title: "Hospital view", blurb: "Queue, credential file, source check, and the local scope decision." },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-3xl font-semibold">Credos</h1>
      <p className="mt-2">Verify once, decide locally.</p>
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
