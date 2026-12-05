import { NextResponse } from "next/server";
import { getRulesForLocation, checkDoctorAtLocation, locateByPostcode, locateByName, getLocations } from "@/lib/rules";
import { getDoctor } from "@/lib/data/loaders";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action") ?? "locations";

  if (action === "locations") {
    const locations = await getLocations();
    const healthServices = locations.filter((l) => l.level === "health_service");
    return NextResponse.json(healthServices);
  }

  if (action === "locate") {
    const postcode = searchParams.get("postcode");
    const name = searchParams.get("name");
    if (postcode) {
      const result = await locateByPostcode(postcode);
      if (!result) return NextResponse.json({ error: "Postcode not found" }, { status: 404 });
      return NextResponse.json(result);
    }
    if (name) {
      const result = await locateByName(name);
      if (!result) return NextResponse.json({ error: "Location not found" }, { status: 404 });
      return NextResponse.json(result);
    }
    return NextResponse.json({ error: "postcode or name param required" }, { status: 400 });
  }

  if (action === "rules") {
    const locationId = searchParams.get("location");
    if (!locationId) return NextResponse.json({ error: "location param required" }, { status: 400 });
    const rules = await getRulesForLocation(locationId);
    return NextResponse.json(rules);
  }

  if (action === "check") {
    const locationId = searchParams.get("location");
    const doctorId = searchParams.get("doctor");
    if (!locationId || !doctorId) {
      return NextResponse.json({ error: "location and doctor params required" }, { status: 400 });
    }
    const doctor = await getDoctor(doctorId);
    if (!doctor) return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
    const result = await checkDoctorAtLocation(locationId, { name: doctor.name, credentials: doctor.credentials });
    return NextResponse.json(result);
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
