"use client";

import { useEffect, useState } from "react";
import HospitalApp from "@/components/hospital-ui/HospitalApp";
import "@/styles/hospital-ui.css";

type HospitalOption = { id: string; name: string; town: string; state: string; entity_type: string };

export default function HospitalViewPage() {
  const [hospitalId, setHospitalId] = useState<string | null>(null);
  const [hospitals, setHospitals] = useState<HospitalOption[]>([]);
  const [cases, setCases] = useState<unknown[] | null>(null);
  const [hospitalName, setHospitalName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("hospital");
    if (id) {
      setHospitalId(id);
      return;
    }
    fetch("/api/hospital-workspace")
      .then((r) => r.json())
      .then((data) => {
        setHospitals(data.hospitals ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!hospitalId) return;
    setLoading(true);
    fetch(`/api/hospital-workspace?hospital=${hospitalId}`)
      .then((r) => r.json())
      .then((data) => {
        setCases(data.cases ?? []);
        setHospitalName(data.hospital?.name ?? "");
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [hospitalId]);

  if (!hospitalId && !loading && hospitals.length > 0) {
    return (
      <div style={{ maxWidth: 390, margin: "0 auto", padding: "20px 16px", fontFamily: "Inter, system-ui, sans-serif" }}>
        <h1 style={{ fontSize: 20, fontWeight: 600, color: "#0F2A43", marginBottom: 4 }}>Hospital workspace</h1>
        <p style={{ fontSize: 14, color: "#6B7B8D", marginBottom: 20 }}>Select a hospital to view its credentialling queue.</p>
        {hospitals.map((h) => (
          <button
            key={h.id}
            onClick={() => setHospitalId(h.id)}
            style={{
              display: "block", width: "100%", textAlign: "left",
              padding: "14px 16px", marginBottom: 8, borderRadius: 10,
              border: "1px solid #DCE7F2", background: "#fff", cursor: "pointer",
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 600, color: "#0F2A43" }}>{h.name}</div>
            <div style={{ fontSize: 13, color: "#6B7B8D", marginTop: 2 }}>
              {h.town}, {h.state} · {h.entity_type}
            </div>
          </button>
        ))}
        <button
          onClick={() => setHospitalId("demo")}
          style={{
            display: "block", width: "100%", textAlign: "left",
            padding: "14px 16px", marginTop: 16, borderRadius: 10,
            border: "1px dashed #DCE7F2", background: "#FAFAFA", cursor: "pointer",
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 600, color: "#6B7B8D" }}>Demo mode</div>
          <div style={{ fontSize: 13, color: "#9BA8B5", marginTop: 2 }}>Hardcoded demo with Wirra Creek Health Service</div>
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ maxWidth: 390, margin: "0 auto", padding: "60px 16px", textAlign: "center", fontFamily: "Inter, system-ui, sans-serif" }}>
        <div style={{ fontSize: 15, color: "#6B7B8D" }}>Loading…</div>
      </div>
    );
  }

  if (hospitalId === "demo" || !cases) {
    return <HospitalApp />;
  }

  return <HospitalApp initialCases={cases} hospitalName={hospitalName} hospitalId={hospitalId ?? undefined} />;
}
