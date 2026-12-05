import { NextResponse } from "next/server";
import { verifyCredentialFile, verifyCredentialFileForLocation } from "@/lib/credential-file";
import type { CredentialFile } from "@/lib/zkproof";

export async function POST(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const locationId = searchParams.get("location");

    const credentialFile = (await req.json()) as CredentialFile;

    if (!credentialFile.version || !credentialFile.credentials) {
      return NextResponse.json({ error: "Invalid credential file format" }, { status: 400 });
    }

    if (locationId) {
      const result = await verifyCredentialFileForLocation(credentialFile, locationId);
      return NextResponse.json(result);
    }

    const verification = await verifyCredentialFile(credentialFile);
    return NextResponse.json(verification);
  } catch (e) {
    return NextResponse.json({ error: "Failed to verify credential file", detail: String(e) }, { status: 400 });
  }
}
