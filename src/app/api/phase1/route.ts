import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const config = db.prepare("SELECT * FROM competition_config WHERE id = 1").get() as Record<string, unknown>;
  if (config.is_paused === 1 && user.role !== "admin") {
    return NextResponse.json({ error: "Competition is currently paused by Admin.", paused: true }, { status: 403 });
  }

  let paper = db
    .prepare("SELECT * FROM assigned_papers WHERE user_id = ? AND phase = 1")
    .get(Number(user.id)) as Record<string, unknown> | undefined;

  if (!paper) {
    const allQs = db
      .prepare("SELECT * FROM questions WHERE phase = 1 AND is_published = 1")
      .all() as Array<Record<string, unknown>>;

    const easyQs = shuffle(allQs.filter((q) => q.difficulty === "easy")).slice(0, 10);
    const mediumQs = shuffle(allQs.filter((q) => q.difficulty === "medium")).slice(0, 10);
    const hardQs = shuffle(allQs.filter((q) => q.difficulty === "hard")).slice(0, 5);
    const pickedIds = new Set([...easyQs, ...mediumQs, ...hardQs].map((q) => q.id));
    const remaining = shuffle(allQs.filter((q) => !pickedIds.has(q.id)));
    const selected = shuffle([...easyQs, ...mediumQs, ...hardQs, ...remaining].slice(0, 25));
    const qIds = selected.map((q) => Number(q.id));
    const optionOrders: Record<string, string[]> = {};

    for (const q of selected) {
      const opts = JSON.parse(String(q.options_json || "[]")) as string[];
      optionOrders[String(q.id)] = shuffle(opts);
    }

    db.prepare(
      `INSERT INTO assigned_papers (user_id, phase, question_ids_json, option_orders_json)
       VALUES (?, 1, ?, ?)`
    ).run(Number(user.id), JSON.stringify(qIds), JSON.stringify(optionOrders));

    paper = db
      .prepare("SELECT * FROM assigned_papers WHERE user_id = ? AND phase = 1")
      .get(Number(user.id)) as Record<string, unknown>;
  }

  const qIds = JSON.parse(String(paper.question_ids_json)) as number[];
  const optionOrders = JSON.parse(String(paper.option_orders_json)) as Record<string, string[]>;

  const questions = qIds.map((id) => {
    const q = db
      .prepare("SELECT id, category, difficulty, title, prompt_text, marks FROM questions WHERE id = ?")
      .get(id) as Record<string, unknown>;
    return {
      ...q,
      options: optionOrders[String(id)] || [],
    };
  });

  const savedSubs = db
    .prepare("SELECT question_id, answer_text FROM submissions WHERE user_id = ? AND phase = 1")
    .all(Number(user.id)) as Array<{ question_id: number; answer_text: string }>;

  const savedAnswers: Record<string, string> = {};
  for (const s of savedSubs) {
    savedAnswers[String(s.question_id)] = s.answer_text;
  }

  return NextResponse.json({
    paper: {
      started_at: paper.started_at,
      submitted_at: paper.submitted_at,
      total_score: paper.total_score,
      duration_min: config.phase1_duration_min,
    },
    questions,
    savedAnswers,
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action, questionId, answer, answers } = body;
  const db = getDb();

  const paper = db
    .prepare("SELECT * FROM assigned_papers WHERE user_id = ? AND phase = 1")
    .get(Number(user.id)) as Record<string, unknown> | undefined;

  if (!paper) return NextResponse.json({ error: "No active paper found." }, { status: 404 });
  if (paper.submitted_at) {
    return NextResponse.json({ error: "Phase 1 already submitted." }, { status: 400 });
  }

  if (action === "save") {
    const q = db
      .prepare("SELECT id, correct_answer, marks FROM questions WHERE id = ?")
      .get(Number(questionId)) as { id: number; correct_answer: string; marks: number } | undefined;

    const userAns = String(answer || "").trim();
    const isCorrect = q && userAns === q.correct_answer.trim() ? 1 : 0;
    const pts = q && isCorrect ? q.marks : 0;

    db.prepare(
      `INSERT INTO submissions (user_id, phase, question_id, answer_text, is_correct, score)
       VALUES (?, 1, ?, ?, ?, ?)
       ON CONFLICT(user_id, phase, question_id) DO UPDATE SET
       answer_text = excluded.answer_text, is_correct = excluded.is_correct, score = excluded.score, updated_at = datetime('now')`
    ).run(Number(user.id), Number(questionId), userAns, isCorrect, pts);

    // Update live Phase 1 score & total_points immediately for multiplayer Admin live window
    const sumRow = db
      .prepare("SELECT COALESCE(SUM(score), 0) as p1_total FROM submissions WHERE user_id = ? AND phase = 1")
      .get(Number(user.id)) as { p1_total: number };
    const p1Score = sumRow.p1_total;

    db.prepare(
      "UPDATE users SET phase1_score = ?, total_points = ? + phase2_score + phase3_score WHERE id = ?"
    ).run(p1Score, p1Score, Number(user.id));

    return NextResponse.json({ success: true, liveScore: p1Score });
  }

  if (action === "submit") {
    const qIds = JSON.parse(String(paper.question_ids_json)) as number[];
    const answerMap: Record<string, string> = answers || {};

    let totalScore = 0;
    let correctCount = 0;

    for (const qId of qIds) {
      const q = db
        .prepare("SELECT id, correct_answer, difficulty, marks FROM questions WHERE id = ?")
        .get(qId) as { id: number; correct_answer: string; difficulty: string; marks: number };

      const userAns = (answerMap[String(qId)] || "").trim();
      const isCorrect = userAns === q.correct_answer.trim() ? 1 : 0;
      const pts = isCorrect ? q.marks : 0;
      if (isCorrect) correctCount++;
      totalScore += pts;

      db.prepare(
        `INSERT INTO submissions (user_id, phase, question_id, answer_text, is_correct, score)
         VALUES (?, 1, ?, ?, ?, ?)
         ON CONFLICT(user_id, phase, question_id) DO UPDATE SET
         answer_text = excluded.answer_text, is_correct = excluded.is_correct, score = excluded.score, updated_at = datetime('now')`
      ).run(Number(user.id), qId, userAns, isCorrect, pts);
    }

    db.prepare(
      "UPDATE assigned_papers SET submitted_at = datetime('now'), total_score = ? WHERE user_id = ? AND phase = 1"
    ).run(totalScore, Number(user.id));

    const earnedCoins = Math.floor(totalScore * 0.5);
    const earnedXp = totalScore * 2;
    db.prepare(
      `UPDATE users SET phase1_score = ?, total_points = ? + phase2_score + phase3_score, coins = coins + ?, xp = xp + ? WHERE id = ?`
    ).run(totalScore, totalScore, earnedCoins, earnedXp, Number(user.id));

    db.prepare("UPDATE competition_config SET active_phase = 0 WHERE id = 1").run();

    return NextResponse.json({
      success: true,
      totalScore,
      correctCount,
      totalQuestions: qIds.length,
      earnedCoins,
      earnedXp,
    });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
