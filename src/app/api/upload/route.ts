import { NextResponse } from "next/server";
import { createHash } from "crypto";

export async function POST(req: Request) {
  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const credentialType = formData.get("credential_type") as string | null;
  const doctorId = formData.get("doctor_id") as string | null;

  if (!file || !credentialType || !doctorId) {
    return NextResponse.json(
      { error: "file, credential_type, and doctor_id are required" },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const contentHash = createHash("sha256").update(buffer).digest("hex");

  return NextResponse.json({
    doctor_id: doctorId,
    credential_type: credentialType,
    filename: file.name,
    size_bytes: buffer.length,
    content_hash: contentHash,
    mime_type: file.type,
    uploaded_at: new Date().toISOString(),
    simulated: true,
  });
}
