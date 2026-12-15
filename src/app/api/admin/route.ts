import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const exportCsv = searchParams.get("export") === "csv";
  const db = getDb();

  if (exportCsv) {
    const rows = db
      .prepare(
        `SELECT commander_id, name, email, college, total_points, phase1_score, phase2_score, phase3_score, coins, xp, qualified_phase2, qualified_phase3
         FROM users WHERE role = 'student' ORDER BY total_points DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const header = "Commander ID,Name,Email,College,Total Points,Phase 1,Phase 2,Phase 3,Coins,XP,Phase 2 Qualified,Phase 3 Finalist\n";
    const body = rows
      .map(
        (r) =>
          `"${r.commander_id}","${r.name}","${r.email}","${r.college}",${r.total_points},${r.phase1_score},${r.phase2_score},${r.phase3_score},${r.coins},${r.xp},${r.qualified_phase2},${r.qualified_phase3}`
      )
      .join("\n");

    return new NextResponse(header + body, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="prompt-war-results.csv"',
      },
    });
  }

  const config = db.prepare("SELECT * FROM competition_config WHERE id = 1").get();
  const students = db
    .prepare(
      `SELECT id, name, email, commander_id, college, total_points, phase1_score, phase2_score, phase3_score,
              coins, xp, qualified_phase2, qualified_phase3, approved
       FROM users WHERE role = 'student' ORDER BY total_points DESC`
    )
    .all();
  const questions = db.prepare("SELECT * FROM questions ORDER BY phase ASC, id DESC").all();
  const phase3Attempts = db
    .prepare(
      `SELECT p.*, u.name as student_name, u.commander_id, q.title as question_title
       FROM phase3_attempts p
       JOIN users u ON p.user_id = u.id
       JOIN questions q ON p.question_id = q.id
       ORDER BY p.created_at DESC`
    )
    .all();
  const auditLogs = db
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50")
    .all();

  return NextResponse.json({ config, students, questions, phase3Attempts, auditLogs });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const body = await req.json();
  const { action } = body;
  const db = getDb();

  if (action === "update_config") {
    const c = body.config;
    db.prepare(
      `UPDATE competition_config SET
        active_phase = ?, is_paused = ?, phase1_duration_min = ?, phase2_duration_min = ?, phase3_duration_min = ?,
        phase1_qualify_pct = ?, phase2_qualify_pct = ?, ai_provider = ?, ai_model = ?
       WHERE id = 1`
    ).run(
      Number(c.active_phase),
      Number(c.is_paused ? 1 : 0),
      Number(c.phase1_duration_min),
      Number(c.phase2_duration_min),
      Number(c.phase3_duration_min),
      Number(c.phase1_qualify_pct),
      Number(c.phase2_qualify_pct),
      String(c.ai_provider),
      String(c.ai_model)
    );
    db.prepare("INSERT INTO audit_logs (actor_id, action, details) VALUES (?, 'UPDATE_CONFIG', ?)").run(
      Number(user.id),
      `Updated competition config: Phase ${c.active_phase}, Paused=${c.is_paused}`
    );
    return NextResponse.json({ success: true });
  }

  if (action === "run_qualification") {
    const config = db.prepare("SELECT * FROM competition_config WHERE id = 1").get() as Record<string, unknown>;
    const students = db
      .prepare("SELECT id, phase1_score, phase2_score, total_points FROM users WHERE role = 'student' AND approved = 1 ORDER BY total_points DESC, xp DESC")
      .all() as Array<{ id: number; phase1_score: number; phase2_score: number; total_points: number }>;

    const p2Count = Math.max(1, Math.ceil((students.length * Number(config.phase1_qualify_pct)) / 100));
    const p3Count = Number(config.phase3_top_count || 3);

    db.prepare("UPDATE users SET qualified_phase2 = 0, qualified_phase3 = 0 WHERE role = 'student'").run();
    students.slice(0, p2Count).forEach((s) => {
      db.prepare("UPDATE users SET qualified_phase2 = 1 WHERE id = ?").run(s.id);
    });
    students.slice(0, p3Count).forEach((s) => {
      db.prepare("UPDATE users SET qualified_phase3 = 1 WHERE id = ?").run(s.id);
    });

    db.prepare("INSERT INTO audit_logs (actor_id, action, details) VALUES (?, 'RUN_QUALIFICATION', ?)").run(
      Number(user.id),
      `Qualified ${p2Count} for Phase 2 and Top ${p3Count} for Phase 3`
    );
    return NextResponse.json({ success: true, p2Count, p3Count });
  }

  if (action === "announce_champion") {
    const top = db
      .prepare("SELECT id, name FROM users WHERE role = 'student' AND approved = 1 ORDER BY total_points DESC LIMIT 1")
      .get() as { id: number; name: string } | undefined;

    if (top) {
      db.prepare("UPDATE competition_config SET champion_announced = 1, champion_user_id = ?, active_phase = 4 WHERE id = 1").run(
        top.id
      );
      db.prepare("INSERT INTO audit_logs (actor_id, action, target_user_id, details) VALUES (?, 'ANNOUNCE_CHAMPION', ?, ?)").run(
        Number(user.id),
        top.id,
        `Crowned ${top.name} as PROMPT WAR GRAND CHAMPION`
      );
    }
    return NextResponse.json({ success: true, champion: top });
  }

  if (action === "add_question") {
    const q = body.question;
    db.prepare(
      `INSERT INTO questions (phase, category, type, difficulty, title, prompt_text, starter_code, options_json, correct_answer, marks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      Number(q.phase),
      String(q.category),
      String(q.type),
      String(q.difficulty),
      String(q.title),
      String(q.prompt_text),
      String(q.starter_code || ""),
      JSON.stringify(q.options || []),
      String(q.correct_answer || ""),
      Number(q.marks || 15)
    );
    return NextResponse.json({ success: true });
  }

  if (action === "delete_question") {
    db.prepare("DELETE FROM questions WHERE id = ?").run(Number(body.questionId));
    return NextResponse.json({ success: true });
  }

  if (action === "toggle_student_approval") {
    db.prepare("UPDATE users SET approved = CASE WHEN approved = 1 THEN 0 ELSE 1 END WHERE id = ?").run(
      Number(body.studentId)
    );
    return NextResponse.json({ success: true });
  }

  if (action === "review_phase3") {
    const { attemptId, newAccuracy, newPoints } = body;
    db.prepare(
      "UPDATE phase3_attempts SET accuracy_pct = ?, points_awarded = ?, admin_reviewed = 1, disputed = 0 WHERE id = ?"
    ).run(Number(newAccuracy), Number(newPoints), Number(attemptId));
    db.prepare("INSERT INTO audit_logs (actor_id, action, details) VALUES (?, 'REVIEW_PHASE3', ?)").run(
      Number(user.id),
      `Reviewed Phase 3 attempt #${attemptId}: set accuracy=${newAccuracy}%, points=${newPoints}`
    );
    return NextResponse.json({ success: true });
  }

  if (action === "set_active_phase") {
    const phase = Number(body.phase);
    if (![0, 1, 2, 3].includes(phase)) {
      return NextResponse.json({ error: "Invalid level." }, { status: 400 });
    }
    db.prepare("UPDATE competition_config SET active_phase = ? WHERE id = 1").run(phase);
    if (phase > 0) {
      db.prepare("DELETE FROM assigned_papers WHERE user_id = ? AND phase = ?").run(Number(user.id), phase);
      if (phase === 2) {
        db.prepare("DELETE FROM phase2_attempts WHERE user_id = ?").run(Number(user.id));
      }
      if (phase === 3) {
        db.prepare("DELETE FROM phase3_attempts WHERE user_id = ?").run(Number(user.id));
      }
    }
    db.prepare("INSERT INTO audit_logs (actor_id, action, details) VALUES (?, 'SET_ACTIVE_PHASE', ?)").run(
      Number(user.id),
      `Admin selected Level ${phase}`
    );
    return NextResponse.json({ success: true, active_phase: phase });
  }

  if (action === "reset_round") {
    db.prepare("DELETE FROM submissions").run();
    db.prepare("DELETE FROM assigned_papers").run();
    db.prepare("DELETE FROM phase3_attempts").run();
    db.prepare(
      `UPDATE users SET phase1_score = 0, phase2_score = 0, phase3_score = 0, total_points = 0,
       qualified_phase2 = 0, qualified_phase3 = 0 WHERE role = 'student'`
    ).run();
    db.prepare("UPDATE competition_config SET champion_announced = 0, champion_user_id = NULL WHERE id = 1").run();
    db.prepare("INSERT INTO audit_logs (actor_id, action, details) VALUES (?, 'RESET_ROUND', ?)").run(
      Number(user.id),
      "Reset all player scores and papers for next round"
    );
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Invalid admin action." }, { status: 400 });
}
