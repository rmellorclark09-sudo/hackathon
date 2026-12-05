import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ doctorId: string; type: string }> },
) {
  const { doctorId, type } = await params;

  if (!/^DOC-\d{3}$/.test(doctorId)) {
    return NextResponse.json({ error: "Invalid doctor ID" }, { status: 400 });
  }

  const safeName = type.replace(/[^a-z_-]/gi, "");
  const pdfPath = join(
    process.cwd(),
    "data",
    "mock-documents",
    doctorId,
    `${safeName}.pdf`,
  );

  if (!existsSync(pdfPath)) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const buffer = await readFile(pdfPath);
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeName}.pdf"`,
    },
  });
}
