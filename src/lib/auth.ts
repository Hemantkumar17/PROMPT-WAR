import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { ensureSeeded } from "./seed";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "prompt-war-super-secret-key-2026-esports"
);

export const COOKIE_NAME = "pw_session";

export interface SessionPayload {
  userId: number;
  role: "student" | "admin";
  commanderId: string;
  sessionId?: string;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(SECRET);
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return {
      userId: Number(payload.userId),
      role: payload.role as "student" | "admin",
      commanderId: String(payload.commanderId),
      sessionId: payload.sessionId ? String(payload.sessionId) : undefined,
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  ensureSeeded();
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySession(token);
  if (!session) return null;

  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, name, email, role, commander_id, avatar, college, xp, level, coins,
              total_points, phase1_score, phase2_score, phase3_score,
              qualified_phase2, qualified_phase3, approved, badges, created_at
       FROM users WHERE id = ?`
    )
    .get(session.userId) as Record<string, unknown> | undefined;

  return user || null;
}
