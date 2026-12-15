import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

function calculateAccuracyReward(accuracyPct: number): { points: number; coins: number } {
  const points = accuracyPct >= 95 ? 100 : Math.min(100, Math.max(0, Math.round(accuracyPct)));
  return { points, coins: Math.floor(points * 0.5) };
}

function evaluateAiResponseAgainstRubric(aiResponse: string, testCasesJson: string): { accuracyPct: number; notes: string } {
  let concepts: string[] = [];
  try {
    const parsed = JSON.parse(testCasesJson || "[]");
    if (Array.isArray(parsed)) {
      concepts = parsed.map(String);
    } else if (parsed && Array.isArray(parsed.requiredConcepts)) {
      concepts = parsed.requiredConcepts.map(String);
    }
  } catch {
    concepts = [];
  }
  if (concepts.length === 0) {
    return { accuracyPct: aiResponse.length > 100 ? 85 : 40, notes: "Evaluated on completeness." };
  }

  const lower = aiResponse.toLowerCase();
  let matched = 0;
  const missing: string[] = [];
  for (const c of concepts) {
    if (lower.includes(c.toLowerCase())) {
      matched++;
    } else {
      missing.push(c);
    }
  }

  const accuracyPct = Math.round((matched / concepts.length) * 100);
  const notes =
    missing.length === 0
      ? "All required rubric criteria satisfied."
      : `Matched ${matched}/${concepts.length} criteria. Missing: ${missing.join(", ")}`;
  return { accuracyPct, notes };
}

async function callConfiguredAI(
  config: Record<string, unknown>,
  userPrompt: string,
  challengeContext: string
): Promise<string> {
  const provider = String(config.ai_provider || "openai");
  const model = String(config.ai_model || "gpt-4o-mini");
  const maxTokens = Number(config.ai_max_tokens || 800);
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
            content: `You are an AI solver in the PROMPT WAR competition. Solve the user's prompt accurately.\nChallenge Context: ${challengeContext}`,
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
          contents: [{ parts: [{ text: `Context: ${challengeContext}\n\nPrompt: ${userPrompt}` }] }],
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
  if (Number(config.is_paused) === 1 && user.role !== "admin") {
    return NextResponse.json({ error: "Competition is currently paused by Admin." }, { status: 403 });
  }

  const questions = db
    .prepare(
      "SELECT id, category, type, difficulty, title, prompt_text, starter_code AS image_url, marks FROM questions WHERE phase = 3 AND is_published = 1 ORDER BY id ASC LIMIT 10"
    )
    .all();

  const paper = db
    .prepare("SELECT id, submitted_at, total_score, time_taken_sec FROM assigned_papers WHERE user_id = ? AND phase = 3")
    .get(Number(user.id)) as { id: number; submitted_at: string | null; total_score: number; time_taken_sec: number } | undefined;

  const attempts = db
    .prepare(
      `SELECT id, question_id, attempt_number, user_prompt, ai_response, accuracy_pct,
              points_awarded, coins_awarded, evaluation_notes, disputed, created_at
       FROM phase3_attempts
       WHERE user_id = ?
       ORDER BY question_id ASC, attempt_number ASC`
    )
    .all(Number(user.id));

  return NextResponse.json({
    questions,
    attempts,
    paper: paper || null,
    player: {
      name: user.name,
      avatar: user.avatar,
      commander_id: user.commander_id,
      session_id: user.session_id || "",
    },
    aiModel: `${config.ai_provider} / ${config.ai_model}`,
    durationMin: config.phase3_duration_min,
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const config = db.prepare("SELECT * FROM competition_config WHERE id = 1").get() as Record<string, unknown>;
  if (Number(config.is_paused) === 1 && user.role !== "admin") {
    return NextResponse.json({ error: "Competition is currently paused by Admin." }, { status: 403 });
  }

  const { questionId, userPrompt, action, attemptId, timeTakenSec } = await req.json();

  if (action === "finish") {
    const existingPaper = db
      .prepare("SELECT id, submitted_at, total_score FROM assigned_papers WHERE user_id = ? AND phase = 3")
      .get(Number(user.id)) as { id: number; submitted_at: string | null; total_score: number } | undefined;

    if (existingPaper?.submitted_at) {
      return NextResponse.json({
        success: true,
        alreadySubmitted: true,
        totalScore: existingPaper.total_score,
      });
    }

    const attempts = db
      .prepare("SELECT question_id, points_awarded, accuracy_pct FROM phase3_attempts WHERE user_id = ?")
      .all(Number(user.id)) as Array<{ question_id: number; points_awarded: number; accuracy_pct: number }>;

    const totalScore = Math.min(
      1000,
      attempts.reduce((sum, a) => sum + Number(a.points_awarded || 0), 0)
    );
    const completedCount = attempts.length;
    const unansweredCount = Math.max(0, 10 - completedCount);
    const avgAccuracy =
      completedCount > 0
        ? Math.round(attempts.reduce((sum, a) => sum + Number(a.accuracy_pct || 0), 0) / completedCount)
        : 0;

    const qIds = db
      .prepare("SELECT id FROM questions WHERE phase = 3 AND is_published = 1 ORDER BY id ASC LIMIT 10")
      .all()
      .map((r) => (r as { id: number }).id);

    db.prepare(
      `INSERT INTO assigned_papers (user_id, phase, question_ids_json, submitted_at, total_score, time_taken_sec)
       VALUES (?, 3, ?, datetime('now'), ?, ?)
       ON CONFLICT(user_id, phase) DO UPDATE SET
         submitted_at = datetime('now'),
         total_score = excluded.total_score,
         time_taken_sec = excluded.time_taken_sec`
    ).run(Number(user.id), JSON.stringify(qIds), totalScore, Number(timeTakenSec || 0));

    db.prepare(
      `UPDATE users SET phase3_score = ?, total_points = phase1_score + phase2_score + ? WHERE id = ?`
    ).run(totalScore, totalScore, Number(user.id));

    return NextResponse.json({
      success: true,
      totalScore,
      avgAccuracy,
      completedCount,
      unansweredCount,
      timeTakenSec: Number(timeTakenSec || 0),
    });
  }

  if (action === "dispute" && attemptId) {
    db.prepare("UPDATE phase3_attempts SET disputed = 1 WHERE id = ? AND user_id = ?").run(
      Number(attemptId),
      Number(user.id)
    );
    return NextResponse.json({ success: true, message: "Dispute flagged for Admin review." });
  }

  if (!questionId || !userPrompt?.trim()) {
    return NextResponse.json({ error: "Question ID and prompt are required." }, { status: 400 });
  }

  const wordCount = userPrompt.trim().split(/\s+/).length;
  if (wordCount > 50) {
    return NextResponse.json(
      { error: `Maximum prompt length is 50 words (you entered ${wordCount} words).` },
      { status: 400 }
    );
  }

  const existingAttempts = db
    .prepare("SELECT attempt_number FROM phase3_attempts WHERE user_id = ? AND question_id = ?")
    .all(Number(user.id), Number(questionId)) as Array<{ attempt_number: number }>;

  if (existingAttempts.length >= 1) {
    return NextResponse.json(
      { error: "ONE ATTEMPT RULE: You have already submitted your prompt for this challenge." },
      { status: 400 }
    );
  }

  const attemptNumber = existingAttempts.length + 1;
  const question = db.prepare("SELECT * FROM questions WHERE id = ? AND phase = 3").get(Number(questionId)) as
    | Record<string, unknown>
    | undefined;

  if (!question) {
    return NextResponse.json({ error: "Phase 3 challenge not found." }, { status: 404 });
  }

  let aiResponse = "";
  try {
    aiResponse = await callConfiguredAI(config, userPrompt.trim(), String(question.prompt_text));
  } catch (err) {
    const message = err instanceof Error ? err.message : "AI provider unavailable";
    return NextResponse.json({ error: message }, { status: 503 });
  }

  const { accuracyPct, notes } = evaluateAiResponseAgainstRubric(aiResponse, String(question.test_cases_json));
  const { points, coins } = calculateAccuracyReward(accuracyPct);

  db.prepare(
    `INSERT INTO phase3_attempts (
      user_id, question_id, attempt_number, user_prompt, ai_response,
      accuracy_pct, points_awarded, coins_awarded, evaluation_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(Number(user.id), Number(questionId), attemptNumber, userPrompt.trim(), aiResponse, accuracyPct, points, coins, notes);

  // Award best attempt score for this question
  const bestForQ = db
    .prepare(
      "SELECT MAX(points_awarded) as best_pts, MAX(coins_awarded) as best_coins FROM phase3_attempts WHERE user_id = ? AND question_id = ?"
    )
    .get(Number(user.id), Number(questionId)) as { best_pts: number; best_coins: number };

  // Recalculate total phase 3 score
  const allBest = db
    .prepare(
      `SELECT SUM(max_pts) as total_p3 FROM (
         SELECT MAX(points_awarded) as max_pts FROM phase3_attempts WHERE user_id = ? GROUP BY question_id
       )`
    )
    .get(Number(user.id)) as { total_p3: number | null };

  const newP3Score = allBest?.total_p3 || 0;
  const oldUser = db.prepare("SELECT phase3_score FROM users WHERE id = ?").get(Number(user.id)) as { phase3_score: number };
  const diff = newP3Score - oldUser.phase3_score;

  db.prepare(
    "UPDATE users SET phase3_score = ?, total_points = total_points + ?, coins = coins + ?, xp = xp + ? WHERE id = ?"
  ).run(newP3Score, Math.max(0, diff), bestForQ.best_coins, points * 2, Number(user.id));

  return NextResponse.json({
    success: true,
    attemptNumber,
    aiResponse,
    accuracyPct,
    pointsAwarded: points,
    coinsAwarded: coins,
    evaluationNotes: notes,
  });
}
