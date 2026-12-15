"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { BrainCircuit, Send, AlertTriangle, Lock, Sparkles, Clock, CheckCircle2, ChevronRight } from "lucide-react";
import { useResultRedirect } from "@/lib/useResultRedirect";
import { soundEngine } from "@/lib/sound";
import CartoonAvatar from "@/components/CartoonAvatar";

interface Phase3Q {
  id: number;
  category: string;
  type: string;
  difficulty: string;
  title: string;
  prompt_text: string;
  image_url?: string;
  marks: number;
}

interface Attempt {
  id: number;
  question_id: number;
  attempt_number: number;
  user_prompt: string;
  ai_response: string;
  accuracy_pct: number;
  points_awarded: number;
  evaluation_notes: string;
}

interface PlayerInfo {
  name: string;
  avatar: string;
  commander_id: string;
}

const CHALLENGE_TIME_SEC = 300; // 5 minutes per challenge

function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export default function Phase3Page() {
  const [questions, setQuestions] = useState<Phase3Q[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [player, setPlayer] = useState<PlayerInfo | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [promptInput, setPromptInput] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(CHALLENGE_TIME_SEC);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [finalResult, setFinalResult] = useState<{
    totalScore: number;
    avgAccuracy: number;
    completedCount: number;
    unansweredCount: number;
    timeTakenSec: number;
  } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const totalTimeRef = useRef(0);
  const finishingRef = useRef(false);

  const resultCountdown = useResultRedirect(submitted, 20);

  async function loadData() {
    const res = await fetch("/api/phase3", { cache: "no-store" });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Unable to load Level 3: AI Creation War.");
    } else {
      setQuestions(d.questions || []);
      setAttempts(d.attempts || []);
      if (d.player) setPlayer(d.player);
      if (d.paper?.submitted_at) {
        const comp = (d.attempts || []).length;
        const avgAcc =
          comp > 0
            ? Math.round(
                (d.attempts as Attempt[]).reduce((s, a) => s + Number(a.accuracy_pct || 0), 0) / comp
              )
            : 0;
        setSubmitted(true);
        setFinalResult({
          totalScore: d.paper.total_score || 0,
          avgAccuracy: avgAcc,
          completedCount: comp,
          unansweredCount: Math.max(0, 10 - comp),
          timeTakenSec: d.paper.time_taken_sec || 0,
        });
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  const finishLevel3 = useCallback(async () => {
    if (finishingRef.current || submitted) return;
    finishingRef.current = true;
    const res = await fetch("/api/phase3", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "finish", timeTakenSec: totalTimeRef.current }),
    });
    const d = await res.json();
    if (res.ok) {
      soundEngine.playLevelUp();
      setSubmitted(true);
      setFinalResult({
        totalScore: d.totalScore ?? 0,
        avgAccuracy: d.avgAccuracy ?? 0,
        completedCount: d.completedCount ?? 0,
        unansweredCount: d.unansweredCount ?? 0,
        timeTakenSec: d.timeTakenSec ?? totalTimeRef.current,
      });
    } else {
      finishingRef.current = false;
      setError(d.error || "Failed to finalize Level 3.");
    }
  }, [submitted]);

  const goNextChallenge = useCallback(() => {
    if (currentIdx + 1 >= questions.length) {
      finishLevel3();
    } else {
      setCurrentIdx((i) => i + 1);
      setPromptInput("");
      setSecondsLeft(CHALLENGE_TIME_SEC);
      setError("");
    }
  }, [currentIdx, questions.length, finishLevel3]);

  // 300-second countdown timer per challenge
  useEffect(() => {
    if (loading || submitted || questions.length === 0) return;
    const t = setInterval(() => {
      totalTimeRef.current += 1;
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          goNextChallenge();
          return CHALLENGE_TIME_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [loading, submitted, questions.length, goNextChallenge]);

  async function submitPrompt() {
    if (submitting) return;
    const q = questions[currentIdx];
    if (!q) return;
    const words = countWords(promptInput);
    if (words === 0) {
      setError("Please enter a prompt before submitting.");
      return;
    }
    if (words > 50) {
      setError(`Maximum prompt length is 50 words (currently ${words} words).`);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/phase3", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q.id, userPrompt: promptInput }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Submission failed");
      } else {
        soundEngine.playClick();
        setAttempts((prev) => [...prev, d.attempt]);
        setPromptInput("");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-amber-400 font-mono">
        INITIALIZING LEVEL 3 • AI CREATION WAR...
      </div>
    );
  }

  if (error && questions.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center space-y-4">
        <AlertTriangle className="h-12 w-12 text-amber-400 mx-auto" />
        <h2 className="text-2xl font-bold text-white">Level 3 Access Restricted</h2>
        <p className="text-slate-400">{error}</p>
      </div>
    );
  }

  if (submitted && finalResult) {
    const perfMsg =
      finalResult.totalScore >= 800
        ? "Supreme AI Grandmaster! Outstanding precision and creativity."
        : finalResult.totalScore >= 500
        ? "Strong Tactical Execution! Solid command of AI & code."
        : "Arena Completed! Keep sharpening your prompt engineering.";

    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-2xl rounded-3xl border border-amber-500/40 bg-[#0b1124]/95 p-8 sm:p-10 text-center space-y-6 glow-amber shadow-2xl">
          <div className="flex flex-col items-center gap-3">
            {player?.avatar && <CartoonAvatar avatar={player.avatar} size={76} />}
            <div className="text-xs font-black uppercase tracking-widest text-amber-400">
              Level 3 • AI Creation War Complete
            </div>
            <h1 className="text-3xl font-black text-white">{player?.name || "Commander"}</h1>
            <p className="text-sm text-slate-300">{perfMsg}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-left">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
              <div className="text-xs text-slate-400">Total Points</div>
              <div className="text-2xl font-black text-amber-400">{finalResult.totalScore} / 1000</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
              <div className="text-xs text-slate-400">Average Accuracy</div>
              <div className="text-2xl font-black text-cyan-400">{finalResult.avgAccuracy}%</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
              <div className="text-xs text-slate-400">Total Time</div>
              <div className="text-2xl font-black text-purple-400">
                {Math.floor(finalResult.timeTakenSec / 60)}m {finalResult.timeTakenSec % 60}s
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
              <div className="text-xs text-slate-400">Completed</div>
              <div className="text-xl font-bold text-emerald-400">{finalResult.completedCount} / 10</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
              <div className="text-xs text-slate-400">Unanswered</div>
              <div className="text-xl font-bold text-red-400">{finalResult.unansweredCount}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
              <div className="text-xs text-slate-400">Status</div>
              <div className="text-xl font-bold text-white">Saved</div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 py-3 px-4 text-sm font-mono text-amber-300">
            Redirecting to Admin Login in <span className="font-black text-white">{resultCountdown}s</span>...
          </div>
        </div>
      </div>
    );
  }

  const q = questions[currentIdx];
  const currentAttempt = q ? attempts.find((a) => a.question_id === q.id) : undefined;
  const attemptsLeft = currentAttempt ? 0 : 1;
  const wordCount = countWords(promptInput);
  const progressPct = questions.length > 0 ? Math.round(((currentIdx + (currentAttempt ? 1 : 0)) / questions.length) * 100) : 0;
  const totalPointsSoFar = attempts.reduce((s, a) => s + Number(a.points_awarded || 0), 0);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-[#0b1124]/95 px-6 py-4">
        <div>
          <span className="text-xs font-black uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
            <BrainCircuit className="h-4 w-4" /> Level 3 • AI Creation War
          </span>
          <h1 className="text-lg font-black text-white">
            Challenge {currentIdx + 1} / {questions.length} • {player?.name || "Commander"}
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[10px] uppercase text-slate-400">Score</div>
            <div className="text-lg font-black text-amber-400">{totalPointsSoFar} / 1000</div>
          </div>
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-lg font-bold ${
              secondsLeft <= 30
                ? "border-red-500/60 bg-red-500/20 text-red-300 animate-pulse"
                : "border-slate-700 bg-slate-900 text-amber-400"
            }`}
          >
            <Clock className="h-4 w-4" />
            {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:{String(secondsLeft % 60).padStart(2, "0")}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-amber-500 to-cyan-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>
      )}

      {q && (
        <div className="rounded-2xl border border-slate-800 bg-[#0b1124]/95 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase text-amber-400">{q.category}</span>
              <h2 className="text-xl font-black text-white">{q.title}</h2>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                attemptsLeft > 0 ? "bg-cyan-500/20 text-cyan-300" : "bg-red-500/20 text-red-300"
              }`}
            >
              {attemptsLeft} Attempt Remaining
            </span>
          </div>

          {q.image_url && (
            <div className="rounded-xl border border-slate-700 bg-slate-950 p-3 flex justify-center">
              <img
                src={q.image_url}
                alt={q.title}
                className="max-h-72 rounded-lg object-contain"
              />
            </div>
          )}

          <p className="text-sm text-slate-200 leading-relaxed">{q.prompt_text}</p>

          {!currentAttempt ? (
            <div className="space-y-3">
              <textarea
                rows={4}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Write your precision AI prompt here (max 50 words, 1 attempt only)..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <span className={`text-xs font-mono ${wordCount > 50 ? "text-red-400 font-bold" : "text-slate-400"}`}>
                  {wordCount} / 50 words
                </span>
                <button
                  onClick={submitPrompt}
                  disabled={submitting || wordCount === 0 || wordCount > 50}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 px-6 py-3 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? "Evaluating with AI..." : "Submit Prompt (1 Attempt)"}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" /> AI Evaluation Complete
                  </span>
                  <span className="text-sm font-black text-amber-400">
                    Accuracy: {currentAttempt.accuracy_pct}% • +{currentAttempt.points_awarded} pts
                  </span>
                </div>
                <p className="text-xs text-slate-300">{currentAttempt.evaluation_notes}</p>
                <div className="text-xs text-slate-200 bg-[#050814] p-3 rounded-lg font-mono whitespace-pre-wrap max-h-48 overflow-y-auto">
                  <Sparkles className="h-3 w-3 inline mr-1 text-amber-400" />
                  {currentAttempt.ai_response}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                  <Lock className="h-3.5 w-3.5" /> 1-Attempt Locked
                </span>
                <button
                  onClick={goNextChallenge}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-6 py-3 text-sm font-bold text-white hover:opacity-90"
                >
                  {currentIdx + 1 >= questions.length ? "Finish Level 3" : "Next Challenge"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
