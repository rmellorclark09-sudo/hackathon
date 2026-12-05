# Credos — Credential Pass with Verifiable Proofs

## Problem

Onboarding a doctor to a rural hospital takes ~4 weeks of repeated paperwork.
Every new site re-checks the same documents (registration, police check, WWCC,
indemnity, qualifications). Files get emailed around, printed, re-scanned.

## Solution

A portable credential file where:

1. **Doctor uploads once** — registration, police check, WWCC, indemnity cert,
   signed PDFs, qualification docs.
2. **Each document gets a verifiable proof** — either a ZK proof of the HTTP
   response from the source (Ahpra register lookup), or a hash + signature
   verification of the uploaded PDF.
3. **Hospital verifies the proof, not the file** — they check the hash, the
   proof, and the timestamp. If it's within validity, onboarding skips the
   re-verification step. The actual files stay with the doctor unless the
   hospital needs them for audit.

Trust comes from the government source (Ahpra, AFP, state police), not from
another hospital. The proof is just evidence the source said X at time Y.

## Architecture

```
Doctor uploads doc ──→ Credos hashes it (SHA-256)
                       ├─ If HTTP source exists (Ahpra): zkFetch proof of response
                       ├─ If signed PDF: extract + verify digital signature
                       └─ Bundle: { hash, proof_type, source, timestamp, valid_until }
                            ↓
                       Credential File (JSON + proofs)
                            ↓
Hospital looks up doctor ──→ sees credential list with status
                       ├─ Each item: source, proof hash, timestamp, validity
                       ├─ Can re-verify any proof independently
                       └─ Only local decision remaining: scope of practice at THIS site
```

## Credential types and proof strategy

| Credential | Source | Proof method |
|---|---|---|
| Ahpra registration | ahpra.gov.au register | zkFetch of register lookup → proof of response |
| Police check | AFP / state police PDF | SHA-256 hash of PDF + verify-pdf signature check |
| Working with Children | State check PDF/portal | SHA-256 hash + signature verification |
| Indemnity insurance | Insurer certificate PDF | SHA-256 hash + signature verification |
| Qualifications | University transcript PDF | SHA-256 hash + signature verification |
| Immunisation | AIR record / PDF | SHA-256 hash + signature verification |

## Proof object shape

```typescript
interface CredentialProof {
  credential_type: string;         // "ahpra_registration" | "police_check" | ...
  holder_id: string;               // doctor's registration number
  content_hash: string;            // SHA-256 of the source content or PDF bytes
  proof_type: "zk_http" | "pdf_signature" | "hash_only";
  proof_data: string;              // serialised proof (zkFetch proof or signature info)
  source: string;                  // "ahpra.gov.au" | "afp.gov.au" | ...
  source_verified: boolean;        // did the signature / proof check pass
  timestamp: string;               // ISO datetime of proof generation
  valid_until: string;             // expiry — from the credential itself
  simulated: boolean;              // true in demo, always labelled in UI
}
```

## Libraries

| Need | Library | Notes |
|---|---|---|
| ZK proof of HTTP response | `@reclaimprotocol/zk-fetch` | Fetch wrapper → proof object. Needs Reclaim app ID. AGPL. |
| ZK proof verification | `@reclaimprotocol/js-sdk` | `verifyProof()` on the hospital side |
| PDF signature verification | `verify-pdf` or `@jonz94/verify-pdf` | Checks authenticity, integrity, expiry of signed PDFs |
| Content hashing | Node.js `crypto` (stdlib) | SHA-256, no library needed |
| XML parsing (register) | `fast-xml-parser` (already a common choice) | Convert mock register XML → JSON |

For the hackathon demo: simulate proof generation (flag `simulated: true`) but
structure the data so the real libraries slot in. The verification flow is real
even when the proof is simulated — hash comparison, timestamp check, validity
window all work with real logic.

## Demo flow (updated)

### Doctor side
1. Land on doctor profile → see existing credentials with status
2. "Upload credential" → pick type, upload PDF or trigger Ahpra lookup
3. System generates proof (simulated for demo) → shows hash, source, timestamp
4. Credential appears in profile with green tick + "Simulated" badge

### Hospital side
1. Credential officer sees queue of doctors pending review
2. Opens a doctor's credential file → list of credentials with proof status
3. Clicks any credential → sees proof details (hash, source, when verified, valid until)
4. Can "re-verify" (re-check the proof) → shows pass/fail
5. All automated checks done → officer makes the ONE local decision: scope of practice at this site

### Verification logic (hospital side)
```
for each credential in doctor.credentials:
  1. check proof.valid_until > now          → not expired?
  2. check proof.timestamp is recent enough → within acceptable age?
  3. if proof_type == "zk_http":
       verify zkFetch proof against source  → proof valid?
  4. if proof_type == "pdf_signature":
       re-hash PDF, compare content_hash    → file untampered?
       check PDF signature chain            → signed by expected issuer?
  5. result: VERIFIED | EXPIRED | FAILED | NEEDS_REVIEW
```

## File changes needed

```
src/lib/types.ts          — add CredentialProof type, CredentialStatus enum
src/lib/proof.ts          — hash generation, proof creation (simulated), verification
src/lib/pdf-verify.ts     — thin wrapper around verify-pdf
src/app/api/              — endpoints: credentials, verify, proofs
data/proofs/              — pre-generated proof fixtures for demo doctors
src/components/           — ProofBadge, CredentialCard, VerifyButton, SimulatedLabel
src/app/doctor/           — profile with credential list + upload flow
src/app/hospital/         — queue, credential file, proof inspector, scope decision
```

## What's simulated vs real in the demo

| Layer | Real | Simulated |
|---|---|---|
| Data model and types | ✓ | |
| SHA-256 hashing | ✓ | |
| PDF signature check | ✓ (if we get verify-pdf wired) | fallback |
| zkFetch proof generation | | ✓ (needs Reclaim app ID + live Ahpra) |
| Proof verification logic | ✓ (hash compare, timestamp, validity) | |
| Ahpra register lookup | | ✓ (reads mock XML) |
| Hospital verification flow | ✓ | |
| Scope of practice decision | ✓ (manual, by officer) | |

## Validity and re-verification

- Each proof has a `valid_until` from the credential itself (e.g., registration expiry).
- Proofs also have a `timestamp` — hospitals can set a policy like "proofs older than 90 days need refresh."
- Doctor can re-generate proof at any time → new timestamp, same hash if document unchanged.
- Hospital can independently re-verify any proof → they don't trust the doctor's app, they trust the proof.

## Out of scope (hackathon)

- Real Reclaim integration (needs app ID, live TLS sessions)
- Real Ahpra API (doesn't exist publicly)
- Multi-party proof aggregation
- On-chain anchoring
- Revocation checking beyond expiry dates
- Mobile app (web-first, mobile-responsive)
