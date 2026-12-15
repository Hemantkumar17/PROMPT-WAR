import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";

export async function GET() {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access only. Players cannot view rankings." }, { status: 403 });
  }

  const db = getDb();
  const config = db.prepare("SELECT * FROM competition_config WHERE id = 1").get();
  const leaders = db
    .prepare(
      `SELECT u.id, u.name, u.commander_id, u.avatar, u.college, u.xp, u.level, u.coins,
              u.total_points, u.phase1_score, u.phase2_score, u.phase3_score,
              u.qualified_phase2, u.qualified_phase3,
              (SELECT COUNT(*) FROM submissions s WHERE s.user_id = u.id AND s.phase = 1) as p1_answered,
              (SELECT submitted_at FROM assigned_papers ap WHERE ap.user_id = u.id AND ap.phase = 1) as p1_submitted
       FROM users u
       WHERE u.role = 'student' AND u.approved = 1
       ORDER BY u.total_points DESC, p1_answered DESC, u.id ASC`
    )
    .all();

  return NextResponse.json({ leaders, config, serverTime: new Date().toISOString() });
}
