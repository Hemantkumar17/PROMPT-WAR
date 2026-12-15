import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { COOKIE_NAME, signSession } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    ensureSeeded();
    const { email, password, expectedRole } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const db = getDb();
    const user = db
      .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(name) = LOWER(?)")
      .get(email.trim(), email.trim()) as Record<string, unknown> | undefined;

    if (!user || !bcrypt.compareSync(password, String(user.password_hash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (expectedRole && user.role !== expectedRole) {
      return NextResponse.json({ error: `Access denied. ${expectedRole} account required.` }, { status: 403 });
    }

    if (user.approved === 0) {
      return NextResponse.json({ error: "Your account is pending admin approval." }, { status: 403 });
    }

    const token = await signSession({
      userId: Number(user.id),
      role: user.role as "student" | "admin",
      commanderId: String(user.commander_id),
    });

    const res = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        commander_id: user.commander_id,
      },
    });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
