import { NextResponse } from "next/server";
import { getApplications } from "@/lib/data/loaders";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const hospitalId = searchParams.get("hospital");
  const apps = await getApplications();
  const filtered = hospitalId ? apps.filter((a) => a.hospital_id === hospitalId) : apps;
  return NextResponse.json(filtered);
}
