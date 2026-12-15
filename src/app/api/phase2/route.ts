import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function calculateLevel2Points(accuracyPct: number): number {
  if (accuracyPct >= 95) return 100;
  return Math.max(0, Math.round(accuracyPct));
}

function evaluateOutput(aiOutput: string, criteriaJson: string): { accuracyPct: number; feedback: string } {
  let criteria: string[] = [];
  try {
    criteria = JSON.parse(criteriaJson || "[]");
  } catch {
    criteria = [];
  }
  if (criteria.length === 0) {
    const acc = aiOutput.trim().length > 60 ? 85 : 45;
    return { accuracyPct: acc, feedback: "Evaluated on output completeness and clarity." };
  }

  const lower = aiOutput.toLowerCase();
  let matched = 0;
  const missing: string[] = [];
  for (const token of criteria) {
    if (lower.includes(String(token).toLowerCase())) {
      matched++;
    } else {
      missing.push(token);
    }
  }

  const accuracyPct = Math.round((matched / criteria.length) * 100);
  const feedback =
    missing.length === 0
      ? "Excellent! Output satisfies all visual, logical, and structural criteria."
      : `Matched ${matched}/${criteria.length} criteria. Missing key elements: ${missing.join(", ")}.`;
  return { accuracyPct, feedback };
}

async function callConfiguredAI(
  config: Record<string, unknown>,
  userPrompt: string,
  challengeContext: string
): Promise<string> {
  const provider = String(config.ai_provider || "openai");
  const model = String(config.ai_model || "gpt-4o-mini");
  const maxTokens = Number(config.ai_max_tokens || 600);
  const temperature = Number(config.ai_temperature || 0.2);

  if (provider === "openai") {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is not configured on the server. Contact Admin.");
    }
    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(20000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature,
        messages: [
          {
            role: "system",
            content: `You are the AI engine in PROMPT WAR Level 2. Execute the player's prompt faithfully for this challenge: ${challengeContext}`,
          },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!resp.ok) {
      if (resp.status === 401) {
        throw new Error("OpenAI API key is invalid or expired. Contact Admin.");
      }
      if (resp.status === 429) {
        const errBody = await resp.text().catch(() => "");
        if (errBody.includes("insufficient_quota") || errBody.includes("credit_balance_exhausted")) {
          throw new Error("OpenAI credits exhausted. Please switch AI provider to Gemini or top up credits.");
        }
        throw new Error("OpenAI rate limit exceeded. Please wait a moment and try again.");
      }
      if (resp.status === 404) {
        throw new Error(`Configured AI model (${model}) is unsupported or unavailable. Contact Admin.`);
      }
      throw new Error(`AI service error (${resp.status}). Please contact Admin.`);
    }
    const data = await resp.json();
    return data.choices?.[0]?.message?.content || "";
  }

  if (provider === "gemini") {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured on the server. Contact Admin.");
    }
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Challenge: ${challengeContext}\n\nPlayer Prompt: ${userPrompt}` }] }],
          generationConfig: { temperature, maxOutputTokens: maxTokens },
        }),
      }
    );
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Gemini API error (${resp.status}): ${errText}`);
    }
    const data = await resp.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  throw new Error(`Unsupported AI provider: ${provider}`);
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
    .prepare("SELECT * FROM assigned_papers WHERE user_id = ? AND phase = 2")
    .get(Number(user.id)) as Record<string, unknown> | undefined;

  if (!paper) {
    const allQs = db
      .prepare("SELECT id FROM questions WHERE phase = 2 AND is_published = 1")
      .all() as Array<{ id: number }>;
    const qIds = allQs.map((q) => q.id);
    for (let i = qIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [qIds[i], qIds[j]] = [qIds[j], qIds[i]];
    }
    const selectedIds = qIds.slice(0, 15);

    db.prepare(
      "INSERT INTO assigned_papers (user_id, phase, question_ids_json) VALUES (?, 2, ?)"
    ).run(Number(user.id), JSON.stringify(selectedIds));

    paper = db
      .prepare("SELECT * FROM assigned_papers WHERE user_id = ? AND phase = 2")
      .get(Number(user.id)) as Record<string, unknown>;
  }

  const qIds = JSON.parse(String(paper.question_ids_json)) as number[];
  const questions = qIds.map((id) =>
    db
      .prepare("SELECT id, category, type, difficulty, title, prompt_text, starter_code as image_url, marks FROM questions WHERE id = ?")
      .get(id)
  );

  const attempts = db
    .prepare(
      `SELECT id, question_id, attempt_number, user_prompt, ai_output, accuracy_pct, points_awarded, feedback, created_at
       FROM phase2_attempts
       WHERE user_id = ?
       ORDER BY question_id ASC, attempt_number ASC`
    )
    .all(Number(user.id));

  return NextResponse.json({
    paper: {
      started_at: paper.started_at,
      submitted_at: paper.submitted_at,
      total_score: paper.total_score,
    },
    questions,
    attempts,
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action, questionId, userPrompt, timeTakenSec } = body;
  const db = getDb();

  const paper = db
    .prepare("SELECT * FROM assigned_papers WHERE user_id = ? AND phase = 2")
    .get(Number(user.id)) as Record<string, unknown> | undefined;

  if (!paper) return NextResponse.json({ error: "No active Level 2 session." }, { status: 404 });

  if (action === "attempt") {
    if (paper.submitted_at) {
      return NextResponse.json({ error: "Level 2 already completed." }, { status: 400 });
    }
    const promptText = String(userPrompt || "").trim();
    if (!promptText) {
      return NextResponse.json({ error: "Prompt cannot be empty." }, { status: 400 });
    }
    const words = countWords(promptText);
    if (words > 40) {
      return NextResponse.json({ error: `Prompt exceeds 40-word limit (${words}/40 words).` }, { status: 400 });
    }

    const existingAttempts = db
      .prepare("SELECT attempt_number FROM phase2_attempts WHERE user_id = ? AND question_id = ?")
      .all(Number(user.id), Number(questionId)) as Array<{ attempt_number: number }>;

    if (existingAttempts.length >= 2) {
      return NextResponse.json({ error: "Maximum 2 attempts reached for this challenge." }, { status: 403 });
    }

    const attemptNumber = existingAttempts.length + 1;
    const question = db.prepare("SELECT * FROM questions WHERE id = ? AND phase = 2").get(Number(questionId)) as
      | Record<string, unknown>
      | undefined;
    if (!question) {
      return NextResponse.json({ error: "Challenge not found." }, { status: 404 });
    }

    const config = db.prepare("SELECT * FROM competition_config WHERE id = 1").get() as Record<string, unknown>;

    let aiOutput = "";
    try {
      aiOutput = await callConfiguredAI(config, promptText, String(question.prompt_text));
    } catch (err) {
      const message = err instanceof Error ? err.message : "AI provider unavailable";
      return NextResponse.json({ error: message }, { status: 503 });
    }

    const { accuracyPct, feedback } = evaluateOutput(aiOutput, String(question.test_cases_json));
    const pointsAwarded = calculateLevel2Points(accuracyPct);

    db.prepare(
      `INSERT INTO phase2_attempts (user_id, question_id, attempt_number, user_prompt, ai_output, accuracy_pct, points_awarded, feedback)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(Number(user.id), Number(questionId), attemptNumber, promptText, aiOutput, accuracyPct, pointsAwarded, feedback);

    // Recalculate best score across all Level 2 challenges
    const bestRow = db
      .prepare(
        `SELECT COALESCE(SUM(best_pts), 0) as total_p2 FROM (
           SELECT MAX(points_awarded) as best_pts FROM phase2_attempts WHERE user_id = ? GROUP BY question_id
         )`
      )
      .get(Number(user.id)) as { total_p2: number };

    const p2Score = bestRow.total_p2;
    db.prepare(
      "UPDATE users SET phase2_score = ?, total_points = phase1_score + ? + phase3_score WHERE id = ?"
    ).run(p2Score, p2Score, Number(user.id));

    return NextResponse.json({
      success: true,
      attemptNumber,
      aiOutput,
      accuracyPct,
      pointsAwarded,
      feedback,
      liveTotalScore: p2Score,
    });
  }

  if (action === "finish") {
    if (paper.submitted_at) {
      return NextResponse.json({ success: true, totalScore: paper.total_score });
    }

    const bestRow = db
      .prepare(
        `SELECT COALESCE(SUM(best_pts), 0) as total_p2, COALESCE(AVG(best_acc), 0) as avg_acc FROM (
           SELECT MAX(points_awarded) as best_pts, MAX(accuracy_pct) as best_acc
           FROM phase2_attempts WHERE user_id = ? GROUP BY question_id
         )`
      )
      .get(Number(user.id)) as { total_p2: number; avg_acc: number };

    const totalScore = bestRow.total_p2;
    const avgAccuracy = Math.round(bestRow.avg_acc);

    db.prepare(
      "UPDATE assigned_papers SET submitted_at = datetime('now'), total_score = ?, time_taken_sec = ? WHERE user_id = ? AND phase = 2"
    ).run(totalScore, Number(timeTakenSec || 0), Number(user.id));

    const earnedCoins = Math.floor(totalScore * 0.5);
    const earnedXp = totalScore * 2;
    db.prepare(
      "UPDATE users SET phase2_score = ?, total_points = phase1_score + ? + phase3_score, coins = coins + ?, xp = xp + ? WHERE id = ?"
    ).run(totalScore, totalScore, earnedCoins, earnedXp, Number(user.id));

    db.prepare("UPDATE competition_config SET active_phase = 0 WHERE id = 1").run();

    return NextResponse.json({
      success: true,
      totalScore,
      avgAccuracy,
      earnedCoins,
      totalChallenges: 15,
    });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
