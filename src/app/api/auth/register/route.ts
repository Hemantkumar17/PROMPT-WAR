import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { COOKIE_NAME, signSession } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    ensureSeeded();
    const body = await req.json();
    const { name, college, department, mobile, avatar } = body;
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const email = (body.email || `player_${Date.now()}_${randomNum}@promptwar.local`).toLowerCase().trim();
    const password = body.password || `pw_${randomNum}_pass`;

    if (!name) {
      return NextResponse.json({ error: "Player Name is required." }, { status: 400 });
    }

    const db = getDb();
    try { db.exec("ALTER TABLE users ADD COLUMN department TEXT DEFAULT ''"); } catch {}
    try { db.exec("ALTER TABLE users ADD COLUMN mobile TEXT DEFAULT ''"); } catch {}
    try { db.exec("ALTER TABLE users ADD COLUMN session_id TEXT DEFAULT ''"); } catch {}
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
      return NextResponse.json({ error: "Email is already registered." }, { status: 409 });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const sessionId = crypto.randomUUID();
    const commanderId = `CMD-${sessionId.slice(0, 8).toUpperCase()}`;

    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, commander_id, avatar, college, department, mobile, coins, xp, level, total_points, phase1_score, phase2_score, phase3_score, session_id)
         VALUES (?, ?, ?, 'student', ?, ?, ?, ?, ?, 100, 0, 1, 0, 0, 0, 0, ?)`
      )
      .run(
        name.trim(),
        email.toLowerCase().trim(),
        passwordHash,
        commanderId,
        avatar || "avatar-1",
        college?.trim() || "Tech Institute",
        department?.trim() || "",
        mobile?.trim() || "",
        sessionId
      );

    const userId = Number(result.lastInsertRowid);
    const token = await signSession({ userId, role: "student", commanderId, sessionId });

    const res = NextResponse.json({
      success: true,
      sessionId,
      user: { id: userId, name, email, role: "student", commander_id: commanderId, session_id: sessionId },
    });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
