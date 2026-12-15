"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Clock, Send, Sparkles, CheckCircle2, AlertTriangle, ChevronRight, Lock } from "lucide-react";
import { soundEngine } from "@/lib/sound";
import { useResultRedirect } from "@/lib/useResultRedirect";

interface Challenge {
  id: number;
  category: string;
  difficulty: string;
  title: string;
  prompt_text: string;
  image_url: string;
  marks: number;
}

interface Attempt {
  id: number;
  question_id: number;
  attempt_number: number;
  user_prompt: string;
  ai_output: string;
  accuracy_pct: number;
  points_awarded: number;
  feedback: string;
}

const CHALLENGE_TIME_SEC = 180; // 3 minutes per challenge

function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export default function Phase2Page() {
  const router = useRouter();
  const [questions, setQuestions] = useState<Challenge[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [promptInput, setPromptInput] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(CHALLENGE_TIME_SEC);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const resultCountdown = useResultRedirect(submitted, 20);
  const [finalResult, setFinalResult] = useState<{ totalScore: number; avgAccuracy: number; earnedCoins: number } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const totalTimeRef = useRef(0);

  async function loadData() {
    const res = await fetch("/api/phase2", { cache: "no-store" });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Unable to load Level 2");
    } else {
      setQuestions(d.questions || []);
      setAttempts(d.attempts || []);
      if (d.paper?.submitted_at) {
        setSubmitted(true);
        setFinalResult({
          totalScore: d.paper.total_score || 0,
          avgAccuracy: 0,
          earnedCoins: Math.floor((d.paper.total_score || 0) * 0.5),
        });
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  const finishLevel2 = useCallback(async () => {
    const res = await fetch("/api/phase2", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "finish", timeTakenSec: totalTimeRef.current }),
    });
    const d = await res.json();
    if (res.ok) {
      soundEngine.playLevelUp();
      setSubmitted(true);
      setFinalResult(d);
    }
  }, []);

  const goNextChallenge = useCallback(() => {
    if (currentIdx + 1 >= questions.length) {
      finishLevel2();
    } else {
      setCurrentIdx((i) => i + 1);
      setPromptInput("");
      setSecondsLeft(CHALLENGE_TIME_SEC);
      setError("");
    }
  }, [currentIdx, questions.length, finishLevel2]);

  useEffect(() => {
    if (submitted || loading || questions.length === 0) return;
    const t = setInterval(() => {
      totalTimeRef.current += 1;
      setSecondsLeft((s) => {
        if (s <= 1) {
          goNextChallenge();
          return CHALLENGE_TIME_SEC;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [submitted, loading, questions.length, goNextChallenge]);

  async function submitAttempt() {
    const q = questions[currentIdx];
    if (!q || submitting) return;
    const words = countWords(promptInput);
    if (words === 0 || words > 40) return;

    setSubmitting(true);
    setError("");
    soundEngine.playClick();
    try {
      const res = await fetch("/api/phase2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "attempt", questionId: q.id, userPrompt: promptInput }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "AI evaluation failed");
      } else {
        setPromptInput("");
        await loadData();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="py-20 text-center text-purple-400 font-mono">INITIALIZING LEVEL 2 PROMPT BATTLE...</div>;

  const q = questions[currentIdx];
  const qAttempts = q ? attempts.filter((a) => a.question_id === q.id) : [];
  const attemptsLeft = 2 - qAttempts.length;
  const wordCount = countWords(promptInput);
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="min-h-[calc(100vh-80px)] flex flex-col items-center justify-center px-4 py-6">
      <div className="w-full max-w-4xl space-y-5">
        {!submitted && (
          <>
            <div className="flex items-center justify-between rounded-2xl border border-purple-500/35 bg-[#0b1124]/95 px-6 py-4">
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-purple-400">
                  Level 2 • Prompt Battle
                </span>
                <h1 className="text-lg font-black text-white">
                  Challenge {currentIdx + 1} / {questions.length}
                </h1>
              </div>
              <div
                className={`flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-lg font-bold ${
                  secondsLeft <= 20
                    ? "border-red-500/60 bg-red-500/20 text-red-300 animate-pulse"
                    : "border-slate-700 bg-slate-900 text-amber-400"
                }`}
              >
                <Clock className="h-4 w-4" />
                {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
              </div>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${((currentIdx + 1) / Math.max(1, questions.length)) * 100}%` }}
              />
            </div>
          </>
        )}

        {submitted && finalResult ? (
          <div className="mx-auto max-w-md rounded-3xl border border-cyan-500/40 bg-[#0b1124]/95 p-10 text-center space-y-5 glow-blue shadow-2xl">
            <CheckCircle2 className="h-14 w-14 text-emerald-400 mx-auto" />
            <h2 className="text-3xl font-black text-white">Level 2 Complete!</h2>
            <p className="text-base text-cyan-300">
              Score: <span className="font-black text-white">{finalResult.totalScore} / 1500 pts</span>
            </p>
            <p className="text-sm text-amber-300">
              Avg Accuracy: <span className="font-bold">{finalResult.avgAccuracy}%</span> • Earned{" "}
              <span className="font-bold">{finalResult.earnedCoins} coins</span>
            </p>
          </div>
        ) : q ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b1124]/95 p-6 sm:p-8 space-y-5 glow-purple">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-purple-400">{q.category}</span>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                    attemptsLeft > 0 ? "bg-cyan-500/20 text-cyan-300" : "bg-red-500/20 text-red-300"
                  }`}
                >
                  {attemptsLeft} / 2 Attempts Left
                </span>
                <span className="rounded-md bg-amber-500/15 px-2.5 py-0.5 text-xs font-mono font-bold text-amber-300">
                  Max 100 pts
                </span>
              </div>
            </div>

            <h2 className="text-xl font-bold text-white">{q.title}</h2>
            <p className="text-sm text-slate-300 leading-relaxed">{q.prompt_text}</p>

            {q.image_url && (
              <div className="rounded-xl border border-slate-700 bg-black/40 p-2 flex justify-center">
                <div className="relative inline-block overflow-hidden rounded-lg">
                  <img src={q.image_url} alt={q.title} className="max-h-60 rounded-lg object-contain" />
                  <div className="absolute top-0 left-0 h-12 w-12 rounded-br-2xl bg-[#0b1124]" />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 flex items-center gap-2 text-xs text-red-300">
                <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
              </div>
            )}

            {/* Previous Attempts */}
            {qAttempts.map((att) => (
              <div key={att.id} className="rounded-xl border border-slate-700 bg-slate-900/90 p-4 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-purple-400">Attempt #{att.attempt_number}</span>
                  <span className="font-mono font-bold text-amber-300">
                    Accuracy: {att.accuracy_pct}% • +{att.points_awarded} pts
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono">Prompt: {att.user_prompt}</p>
                <div className="text-xs text-slate-200 bg-[#050814] p-3 rounded-lg font-mono whitespace-pre-wrap max-h-40 overflow-y-auto">
                  {att.ai_output}
                </div>
                <p className="text-xs text-emerald-400">{att.feedback}</p>
              </div>
            ))}

            {/* Prompt Input */}
            {attemptsLeft > 0 ? (
              <div className="space-y-3">
                <textarea
                  rows={3}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder={`Write Prompt Attempt #${qAttempts.length + 1} (max 40 words)...`}
                  className="w-full rounded-xl border border-purple-500/35 bg-[#050814] p-4 text-sm text-white focus:border-purple-400 focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className={`text-xs font-mono font-bold ${wordCount > 40 ? "text-red-400" : "text-slate-400"}`}>
                    {wordCount} / 40 words
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={submitting || wordCount === 0 || wordCount > 40}
                      onClick={submitAttempt}
                      className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-40"
                    >
                      {submitting ? <Sparkles className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      {submitting ? "Evaluating..." : `Submit Attempt #${qAttempts.length + 1}`}
                    </button>
                    <button
                      onClick={goNextChallenge}
                      className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-300 hover:text-white"
                    >
                      {currentIdx + 1 >= questions.length ? "Finish Level 2" : "Next Challenge"}
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                <span className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <Lock className="h-4 w-4" /> Max 2 attempts used for this challenge.
                </span>
                <button
                  onClick={goNextChallenge}
                  className="flex items-center gap-1 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950"
                >
                  {currentIdx + 1 >= questions.length ? "Finish Level 2" : "Next Challenge"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
