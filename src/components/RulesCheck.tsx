"use client";

import { useEffect, useState } from "react";
import { SimulatedLabel } from "./StatusBadge";

interface RuleResult {
  requirement_id: string;
  requirement_name: string;
  status: "pass" | "gap" | "review" | "local" | "not_applicable";
  message: string;
  rule: { rule: string; inherited_from: string; evidence: string; source: string };
}

interface CheckData {
  location: { location_id: string; name: string; chain: string[] };
  doctor_name: string;
  total_rules: number;
  passed: number;
  gaps: number;
  reviews: number;
  local_steps: number;
  results: RuleResult[];
}

const statusConfig: Record<string, { icon: string; color: string; label: string }> = {
  pass: { icon: "✓", color: "text-emerald-600", label: "Pass" },
  gap: { icon: "✕", color: "text-red-600", label: "Gap" },
  review: { icon: "?", color: "text-amber-600", label: "Review" },
  local: { icon: "◎", color: "text-blue-600", label: "Local" },
  not_applicable: { icon: "—", color: "text-gray-400", label: "N/A" },
};

export function RulesCheck({ doctorId, locationId }: { doctorId: string; locationId: string }) {
  const [data, setData] = useState<CheckData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/rules?action=check&location=${locationId}&doctor=${doctorId}`)
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, [doctorId, locationId]);

  if (loading) return <p className="text-sm text-gray-500">Loading rules…</p>;
  if (!data) return <p className="text-sm text-red-500">Failed to load rules</p>;

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Location rules check</h2>
        <SimulatedLabel />
      </div>
      <p className="mt-1 text-xs text-gray-500">
        {data.total_rules} rules from {data.location.chain.join(" → ")}
      </p>

      <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
        <div className="rounded-lg bg-emerald-50 p-2">
          <p className="text-lg font-semibold text-emerald-700">{data.passed}</p>
          <p className="text-emerald-600">Pass</p>
        </div>
        <div className="rounded-lg bg-red-50 p-2">
          <p className="text-lg font-semibold text-red-700">{data.gaps}</p>
          <p className="text-red-600">Gaps</p>
        </div>
        <div className="rounded-lg bg-amber-50 p-2">
          <p className="text-lg font-semibold text-amber-700">{data.reviews}</p>
          <p className="text-amber-600">Review</p>
        </div>
        <div className="rounded-lg bg-blue-50 p-2">
          <p className="text-lg font-semibold text-blue-700">{data.local_steps}</p>
          <p className="text-blue-600">Local</p>
        </div>
      </div>

      <div className="mt-4 space-y-1">
        {data.results.map((r) => {
          const cfg = statusConfig[r.status];
          const isOpen = expanded === r.requirement_id;
          return (
            <div key={r.requirement_id} className="rounded-lg border border-border bg-panel">
              <button
                onClick={() => setExpanded(isOpen ? null : r.requirement_id)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs"
              >
                <span className={`font-mono font-bold ${cfg.color}`}>{cfg.icon}</span>
                <span className="flex-1 font-medium">{r.requirement_name}</span>
                <span className={`text-[10px] ${cfg.color}`}>{cfg.label}</span>
                <span className="text-gray-400">{isOpen ? "▲" : "▼"}</span>
              </button>
              {isOpen && (
                <div className="border-t border-border px-3 pb-3 pt-2 text-xs">
                  <p className={cfg.color}>{r.message}</p>
                  <p className="mt-2 text-gray-600">{r.rule.rule}</p>
                  <p className="mt-1 text-gray-400">
                    From: {r.rule.inherited_from} · Evidence: {r.rule.evidence} · {r.rule.source}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
