import { NextResponse } from "next/server";
import { authenticate, encodeSession, getDemoUsers, SESSION_COOKIE } from "@/lib/auth";

export async function POST(req: Request) {
  const { user_id, pin } = await req.json();
  const user = authenticate(user_id, pin);
  if (!user) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const res = NextResponse.json({ user });
  res.cookies.set(SESSION_COOKIE, encodeSession(user), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8, // 8 hours
  });
  return res;
}

export async function GET() {
  return NextResponse.json({ users: getDemoUsers() });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
