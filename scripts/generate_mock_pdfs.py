"""Generate mock credential PDFs for demo doctors.

Each PDF is a simple single-page document with fields matching the real
Australian credential format. All are clearly marked SAMPLE / SIMULATED.
"""

import json
import os
from pathlib import Path

# We'll use reportlab if available, otherwise fall back to a minimal PDF writer
try:
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas
    HAS_REPORTLAB = True
except ImportError:
    HAS_REPORTLAB = False


DATA_DIR = Path(__file__).parent.parent / "data"
OUT_DIR = DATA_DIR / "mock-documents"
OUT_DIR.mkdir(exist_ok=True)

with open(DATA_DIR / "samples" / "doctors.json") as f:
    raw = json.load(f)
    doctors = raw["doctors"] if isinstance(raw, dict) and "doctors" in raw else raw


def write_minimal_pdf(filepath: str, lines: list[str]):
    """Write a minimal valid PDF without any dependencies."""
    text = "\n".join(lines)
    stream = f"BT /F1 11 Tf 50 780 Td 14 TL ({lines[0]}) Tj"
    for line in lines[1:]:
        safe = line.replace("(", "\\(").replace(")", "\\)")
        stream += f" T* ({safe}) Tj"
    stream += " ET"

    objects = []
    objects.append("1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj")
    objects.append("2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj")
    objects.append(f"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]"
                   f"/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj")
    objects.append(f"4 0 obj<</Length {len(stream)}>>\nstream\n{stream}\nendstream\nendobj")
    objects.append("5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj")

    with open(filepath, "wb") as f:
        f.write(b"%PDF-1.4\n")
        offsets = []
        for obj in objects:
            offsets.append(f.tell())
            f.write(obj.encode() + b"\n")
        xref_pos = f.tell()
        f.write(b"xref\n")
        f.write(f"0 {len(objects) + 1}\n".encode())
        f.write(b"0000000000 65535 f \n")
        for off in offsets:
            f.write(f"{off:010d} 00000 n \n".encode())
        f.write(b"trailer\n")
        f.write(f"<</Size {len(objects) + 1}/Root 1 0 R>>\n".encode())
        f.write(b"startxref\n")
        f.write(f"{xref_pos}\n".encode())
        f.write(b"%%EOF\n")


def make_reportlab_pdf(filepath: str, title: str, lines: list[str]):
    c = canvas.Canvas(filepath, pagesize=A4)
    w, h = A4

    # Watermark
    c.saveState()
    c.setFont("Helvetica-Bold", 60)
    c.setFillColorRGB(0.9, 0.9, 0.9)
    c.translate(w / 2, h / 2)
    c.rotate(45)
    c.drawCentredString(0, 0, "SAMPLE - SIMULATED")
    c.restoreState()

    # Header
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, h - 60, title)
    c.setFont("Helvetica", 9)
    c.drawString(50, h - 78, "THIS IS A SIMULATED DOCUMENT FOR DEMONSTRATION PURPOSES ONLY")

    # Content
    y = h - 110
    c.setFont("Helvetica", 11)
    for line in lines:
        if line.startswith("---"):
            y -= 5
            c.line(50, y, w - 50, y)
            y -= 15
        elif line.startswith("##"):
            c.setFont("Helvetica-Bold", 12)
            c.drawString(50, y, line.replace("## ", ""))
            c.setFont("Helvetica", 11)
            y -= 18
        else:
            c.drawString(50, y, line)
            y -= 16
        if y < 60:
            break

    c.save()


def make_pdf(filepath: str, title: str, lines: list[str]):
    if HAS_REPORTLAB:
        make_reportlab_pdf(filepath, title, lines)
    else:
        write_minimal_pdf(filepath, [f"SAMPLE - {title}"] + lines)


CREDENTIAL_TEMPLATES = {
    "ahpra_registration": lambda d: (
        "Ahpra Certificate of Registration",
        [
            "## Australian Health Practitioner Regulation Agency",
            "## Certificate of Registration",
            "---",
            f"Practitioner:    {d['name']}",
            f"Registration No: {d['registration_number']}",
            f"Profession:      Medical Practitioner",
            f"Specialty:       {d['specialty']}",
            f"Division:        General / Specialist",
            f"Registration Type: General",
            f"Status:          {'Registered' if d['scenario'] != 'suspended' else 'SUSPENDED'}",
            "---",
            f"Conditions:      {'Nil' if 'clean' in d['scenario'] else 'See conditions register'}",
            f"Undertakings:    Nil",
            f"Reprimands:      Nil",
            "---",
            "This certificate was generated from the Register of Practitioners.",
            "Verify at: www.ahpra.gov.au/registration/registers",
            "",
            "Medical Board of Australia",
            "SIMULATED - NOT A REAL AHPRA CERTIFICATE",
        ]
    ),
    "national_police_check": lambda d: (
        "National Police Certificate",
        [
            "## Australian Federal Police",
            "## National Police Certificate",
            "---",
            f"Applicant:       {d['name']}",
            f"Date of Birth:   01/01/1985",
            f"Certificate No:  NPC-{d['doctor_id']}-2026",
            f"Date of Issue:   2026-09-15",
            f"Purpose:         Employment - Healthcare",
            "---",
            "## Result of Search",
            "",
            "The search has found NO Disclosable Court Outcomes.",
            "",
            "This certificate represents a point-in-time check of national",
            "criminal history records as held by Australian police agencies.",
            "---",
            "SIMULATED - NOT A REAL POLICE CERTIFICATE",
        ]
    ),
    "wwcc": lambda d: (
        "Working With Children Check",
        [
            "## Office of the Children's Guardian",
            "## Working With Children Check - Clearance",
            "---",
            f"Applicant:       {d['name']}",
            f"WWCC Number:     WWC{d['doctor_id'].replace('DOC-', '')}2026",
            f"Check Type:      Paid Employment",
            f"Status:          Cleared",
            f"Issue Date:      2026-06-01",
            f"Expiry Date:     2031-06-01",
            "---",
            "This clearance authorises the holder to engage in child-related",
            "work. Employers must verify this clearance online.",
            "---",
            "SIMULATED - NOT A REAL WWCC CLEARANCE",
        ]
    ),
    "professional_indemnity": lambda d: (
        "Certificate of Insurance - Professional Indemnity",
        [
            "## MDA National Insurance Pty Ltd",
            "## Certificate of Currency",
            "## Professional Indemnity Insurance Policy",
            "---",
            f"Insured:         {d['name']}",
            f"Registration No: {d['registration_number']}",
            f"Policy Number:   PIIP-{d['doctor_id']}-2026",
            f"Cover Type:      Medical Practitioner",
            f"Limit:           $20,000,000 any one claim",
            f"Period:           01/07/2026 to 30/06/2027",
            f"Status:          Current",
            "---",
            "This certificate confirms that the insured holds professional",
            "indemnity insurance as required under the Health Practitioner",
            "Regulation National Law.",
            "---",
            "SIMULATED - NOT A REAL INSURANCE CERTIFICATE",
        ]
    ),
    "qualifications": lambda d: (
        "Academic Transcript / Qualification",
        [
            f"## {d['college']}",
            "## Official Academic Record",
            "---",
            f"Graduate:        {d['name']}",
            f"Qualification:   {d['specialty']}",
            f"Award:           Fellowship",
            f"Conferred:       2015-12-15",
            f"Student ID:      STU-{d['doctor_id'].replace('DOC-', '')}",
            "---",
            "This is to certify that the above-named person has been",
            "admitted as a Fellow of the College and is qualified to",
            "practise in the specialty named above.",
            "---",
            "SIMULATED - NOT A REAL ACADEMIC RECORD",
        ]
    ),
    "immunisation_record": lambda d: (
        "Immunisation History Statement",
        [
            "## Australian Immunisation Register",
            "## Immunisation History Statement",
            "---",
            f"Individual:      {d['name']}",
            f"Medicare No:     XXXX XXXXX X",
            f"Date Printed:    2026-10-01",
            "---",
            "## Vaccinations recorded:",
            "  2024-03-15  Influenza (Fluad Quad)",
            "  2023-11-01  COVID-19 (Comirnaty XBB.1.5)",
            "  2023-04-10  Hepatitis B (Engerix-B) - Booster",
            "  2022-02-28  MMR (Priorix)",
            "  2021-09-15  Varicella (Varilrix) - confirmed immune",
            "  2020-06-01  Pertussis/dTpa (Boostrix)",
            "---",
            "Based on this history, this individual has received all",
            "vaccines recommended for healthcare workers.",
            "---",
            "SIMULATED - NOT A REAL IMMUNISATION RECORD",
        ]
    ),
    "cpd_statement": lambda d: (
        "Continuing Professional Development Statement",
        [
            f"## {d['college']}",
            "## CPD Statement of Participation",
            "---",
            f"Practitioner:    {d['name']}",
            f"Registration No: {d['registration_number']}",
            f"CPD Cycle:       2025-2026",
            f"Hours Completed: 50 hours (minimum 50 required)",
            f"Status:          Requirements Met",
            "---",
            "Categories:",
            "  Educational Activities:     25 hours",
            "  Reviewing Performance:      15 hours",
            "  Measuring Outcomes:         10 hours",
            "---",
            "This statement confirms the practitioner has met the",
            "continuing professional development requirements for",
            "the current triennium.",
            "---",
            "SIMULATED - NOT A REAL CPD STATEMENT",
        ]
    ),
    "identity_verification": lambda d: (
        "Identity Verification - 100 Point Check",
        [
            "## Credos Identity Verification Record",
            "## 100-Point Identity Check",
            "---",
            f"Individual:      {d['name']}",
            f"Date Verified:   2026-08-01",
            f"Verified By:     Credos Identity Service",
            "---",
            "## Documents Sighted:",
            "  Australian Passport (70 points)        - Verified",
            "  Australian Driver Licence (40 points)   - Verified",
            "  Total Points:  110",
            "  Status:        PASSED (minimum 100 points)",
            "---",
            "SIMULATED - NOT A REAL IDENTITY VERIFICATION",
        ]
    ),
}


def main():
    for doctor in doctors:
        doc_dir = OUT_DIR / doctor["doctor_id"]
        doc_dir.mkdir(exist_ok=True)

        for cred in doctor["credentials"]:
            ctype = cred["credential_type"]
            if ctype in CREDENTIAL_TEMPLATES:
                title, lines = CREDENTIAL_TEMPLATES[ctype](doctor)
                fname = f"{ctype}.pdf"
                make_pdf(str(doc_dir / fname), title, lines)
                print(f"  {doctor['doctor_id']}/{fname}")

    print(f"\nDone. Files in {OUT_DIR}")


if __name__ == "__main__":
    main()
