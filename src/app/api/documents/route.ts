import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

const VALID_TYPES = [
  "ahpra_registration",
  "national_police_check",
  "wwcc",
  "professional_indemnity",
  "qualifications",
  "immunisation_record",
  "cpd_statement",
];

export async function GET(request: NextRequest) {
  const doctor = request.nextUrl.searchParams.get("doctor");
  const type = request.nextUrl.searchParams.get("type");

  if (!doctor || !type) {
    return NextResponse.json({ error: "Missing doctor or type parameter" }, { status: 400 });
  }

  if (!/^DOC-\d{3}$/.test(doctor)) {
    return NextResponse.json({ error: "Invalid doctor ID" }, { status: 400 });
  }
  if (!VALID_TYPES.includes(type)) {
    return NextResponse.json({ error: "Invalid document type" }, { status: 400 });
  }

  const filePath = path.join(process.cwd(), "data", "mock-documents", doctor, `${type}.pdf`);

  try {
    const buffer = await readFile(filePath);
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${doctor}_${type}.pdf"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }
}
