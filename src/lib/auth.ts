import { cookies } from "next/headers";

export type UserRole = "doctor" | "hospital" | "agency";

export interface SessionUser {
  id: string;
  name: string;
  role: UserRole;
  entity_id: string; // doctor_id or hospital_id
}

// ponytail: hardcoded demo accounts — real auth when this stops being a hackathon
const DEMO_USERS: Record<string, SessionUser & { pin: string }> = {
  "doc-mokoena": {
    id: "doc-mokoena",
    name: "Dr Lachlan Mokoena",
    role: "doctor",
    entity_id: "DOC-001",
    pin: "1234",
  },
  "doc-whitfield": {
    id: "doc-whitfield",
    name: "Dr Priya Whitfield",
    role: "doctor",
    entity_id: "DOC-003",
    pin: "1234",
  },
  "hosp-broken-hill": {
    id: "hosp-broken-hill",
    name: "Broken Hill Health Service",
    role: "hospital",
    entity_id: "HOSP-001",
    pin: "5678",
  },
  "hosp-alice": {
    id: "hosp-alice",
    name: "Alice Springs Hospital",
    role: "hospital",
    entity_id: "NT-ASH",
    pin: "5678",
  },
  "agy-rld": {
    id: "agy-rld",
    name: "Rural Locums Direct",
    role: "agency",
    entity_id: "AGY-RLD",
    pin: "5678",
  },
};

const SESSION_COOKIE = "credos_session";

export function authenticate(userId: string, pin: string): SessionUser | null {
  const user = DEMO_USERS[userId];
  if (!user || user.pin !== pin) return null;
  const { pin: _, ...session } = user;
  return session;
}

export function getDemoUsers(): { id: string; name: string; role: UserRole }[] {
  return Object.values(DEMO_USERS).map(({ id, name, role }) => ({ id, name, role }));
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, "base64").toString()) as SessionUser;
  } catch {
    return null;
  }
}

export function encodeSession(user: SessionUser): string {
  return Buffer.from(JSON.stringify(user)).toString("base64");
}

export { SESSION_COOKIE };
