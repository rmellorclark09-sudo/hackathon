import { NextResponse } from "next/server";
import { getDoctor } from "@/lib/data/loaders";
import { verifyAll } from "@/lib/proof";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const doctorId = searchParams.get("doctor");
  if (!doctorId) return NextResponse.json({ error: "doctor param required" }, { status: 400 });
  const doctor = await getDoctor(doctorId);
  if (!doctor) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const verification = verifyAll(doctor.credentials);
  return NextResponse.json({ doctor_id: doctorId, name: doctor.name, ...verification });
}
