"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import PartnerApp from "@/components/partner/PartnerApp";
import "@/styles/partner.css";

function PartnerInner() {
  const params = useSearchParams();
  const doctorId = params.get("doctor") || undefined;
  return <PartnerApp doctorId={doctorId} />;
}

export default function PartnerPage() {
  return (
    <Suspense>
      <PartnerInner />
    </Suspense>
  );
}
