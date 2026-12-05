import { NextResponse } from "next/server";
import { getHospitals } from "@/lib/data/loaders";

export async function GET() {
  const hospitals = await getHospitals();
  return NextResponse.json(hospitals);
}
