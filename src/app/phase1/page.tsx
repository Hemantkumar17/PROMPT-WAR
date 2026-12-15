"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Clock, CheckCircle2, Zap } from "lucide-react";
import { soundEngine } from "@/lib/sound";
import { useResultRedirect } from "@/lib/useResultRedirect";

interface Question {
  id: number;
  category: string;
  difficulty: string;
  title: string;
  prompt_text: string;
  marks: number;
  options: string[];
}

const QUESTION_TIME_SEC = 20;

export default function Phase1Page() {
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const resultCountdown = useResultRedirect(submitted, 20);
  const [result, setResult] = useState<{ totalScore: number; earnedCoins: number } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(QUESTION_TIME_SEC);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const advancingRef = useRef(false);

  useEffect(() => {
    fetch("/api/phase1")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) {
          setError(d.error);
        } else {
          const qs: Question[] = d.questions || [];
          const saved: Record<string, string> = d.savedAnswers || {};
          setQuestions(qs);
          setAnswers(saved);
          if (d.paper?.submitted_at) {
            setSubmitted(true);
            setResult({
              totalScore: d.paper.total_score,
              earnedCoins: Math.floor((d.paper.total_score || 0) * 0.5),
            });
          } else {
            // Resume at first unanswered question so player cannot re-attempt answered ones
            const firstUnanswered = qs.findIndex((q) => !saved[String(q.id)]);
            if (firstUnanswered >= 0) setCurrentIdx(firstUnanswered);
          }
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const submitAll = useCallback(
    async (finalAnswers: Record<string, string>) => {
      const res = await fetch("/api/phase1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", answers: finalAnswers }),
      });
      const data = await res.json();
      if (res.ok) {
        soundEngine.playLevelUp();
        setSubmitted(true);
        setResult(data);
      } else {
        setError(data.error || "Submission failed");
      }
    },
    []
  );

  const advanceNext = useCallback(
    (updatedAnswers: Record<string, string>) => {
      if (advancingRef.current || submitted) return;
      advancingRef.current = true;

      if (currentIdx + 1 >= questions.length) {
        submitAll(updatedAnswers);
      } else {
        setCurrentIdx((i) => i + 1);
        setSecondsLeft(QUESTION_TIME_SEC);
        advancingRef.current = false;
      }
    },
    [currentIdx, questions.length, submitted, submitAll]
  );

  useEffect(() => {
    if (submitted || loading || error || questions.length === 0) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          advanceNext(answers);
          return QUESTION_TIME_SEC;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [submitted, loading, error, questions.length, advanceNext, answers]);

  async function selectOption(qId: number, opt: string) {
    if (submitted || advancingRef.current) return;
    soundEngine.playClick();
    const updated = { ...answers, [String(qId)]: opt };
    setAnswers(updated);

    await fetch("/api/phase1", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save", questionId: qId, answer: opt }),
    });

    advanceNext(updated);
  }

  if (loading) return <div className="py-20 text-center text-cyan-400 font-mono">INITIALIZING LEVEL 1 ARENA...</div>;
  if (error) return <div className="py-20 text-center text-red-400 font-bold">{error}</div>;

  const q = questions[currentIdx];

  return (
    <div className="min-h-[calc(100vh-80px)] flex flex-col items-center justify-center px-4 py-6">
      <div className="w-full max-w-3xl space-y-6">
      {/* HUD Header */}
      <div className="flex items-center justify-between rounded-2xl border border-cyan-500/30 bg-[#0b1124]/95 px-6 py-4">
        <div>
          <span className="text-xs font-black uppercase tracking-widest text-cyan-400">Level 1 • Knowledge Battle</span>
          <h1 className="text-lg font-black text-white">
            Question {currentIdx + 1} / {questions.length}
          </h1>
        </div>
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-lg font-bold ${
            secondsLeft <= 5
              ? "border-red-500/60 bg-red-500/20 text-red-300 animate-pulse"
              : "border-slate-700 bg-slate-900 text-amber-400"
          }`}
        >
          <Clock className="h-4 w-4" />
          00:{String(secondsLeft).padStart(2, "0")}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all duration-300"
          style={{ width: `${((currentIdx + 1) / Math.max(1, questions.length)) * 100}%` }}
        />
      </div>

      {submitted && result ? (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-8 text-center space-y-4">
          <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto" />
          <h2 className="text-2xl font-black text-white">Level 1 Complete!</h2>
          <p className="text-sm text-emerald-300">
            Score: <span className="font-black">{result.totalScore} pts</span> • Earned{" "}
            <span className="font-black">{result.earnedCoins} coins</span>
          </p>
        </div>
      ) : q ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0b1124] p-7 space-y-6 glow-blue">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
              {q.category}
            </span>
            <span className="rounded-md bg-cyan-500/15 px-2.5 py-0.5 text-xs font-mono font-bold text-cyan-300">
              +{q.marks} pts
            </span>
          </div>

          <h2 className="text-lg font-bold text-white leading-relaxed">{q.prompt_text}</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {q.options.map((opt) => (
              <button
                key={opt}
                onClick={() => selectOption(q.id, opt)}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-left text-sm text-slate-200 hover:border-cyan-400 hover:bg-cyan-500/15 transition"
              >
                <Zap className="inline h-3.5 w-3.5 mr-2 text-cyan-400" />
                {opt}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      </div>
    </div>
  );
}
