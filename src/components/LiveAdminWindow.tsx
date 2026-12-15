"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Award, Lock, Download, Radio, Users, Trophy, Crown, Sparkles, ArrowUp } from "lucide-react";
import CartoonAvatar from "@/components/CartoonAvatar";
import { soundEngine } from "@/lib/sound";

interface LivePlayer {
  id: number;
  name: string;
  commander_id: string;
  avatar: string;
  total_points: number;
  phase1_score: number;
  phase2_score: number;
  phase3_score: number;
  p1_answered: number;
  p1_submitted: string | null;
}

export default function LiveAdminWindow() {
  const [leaders, setLeaders] = useState<LivePlayer[]>([]);
  const [rankUpIds, setRankUpIds] = useState<Record<number, boolean>>({});
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [forbidden, setForbidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showCelebration, setShowCelebration] = useState(false);
  const prevRanksRef = useRef<Record<number, number>>({});
  const autoResettingRef = useRef(false);

  async function fetchLive(active = true) {
    try {
      const r = await fetch("/api/leaderboard", { cache: "no-store" });
      if (r.status === 403 || r.status === 401) {
        if (active) {
          setForbidden(true);
          setLoading(false);
        }
        return;
      }
      const d = await r.json();
      if (active && d?.leaders) {
        const nextLeaders: LivePlayer[] = d.leaders;
        const climbed: Record<number, boolean> = {};
        const nextRanks: Record<number, number> = {};

        nextLeaders.forEach((p, idx) => {
          nextRanks[p.id] = idx + 1;
          const prevRank = prevRanksRef.current[p.id];
          if (prevRank !== undefined && idx + 1 < prevRank) {
            climbed[p.id] = true;
          }
        });

        if (Object.keys(climbed).length > 0) {
          setRankUpIds(climbed);
          setTimeout(() => setRankUpIds({}), 2500);
        }

        prevRanksRef.current = nextRanks;
        setLeaders(nextLeaders);
        setLastUpdated(new Date().toLocaleTimeString());
        setLoading(false);

        const allDone = nextLeaders.length > 0 && nextLeaders.every((l) => Boolean(l.p1_submitted));
        if (allDone && !autoResettingRef.current) {
          autoResettingRef.current = true;
          soundEngine.playLevelUp();
          setShowCelebration(true);
          setTimeout(async () => {
            try {
              await fetch("/api/admin", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "reset_round" }),
              });
              prevRanksRef.current = {};
              setShowCelebration(false);
            } finally {
              autoResettingRef.current = false;
            }
          }, 10000);
        }
      }
    } catch {
      if (active) setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchLive(active);
    const timer = setInterval(() => fetchLive(active), 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (loading) {
    return <div className="py-20 text-center text-cyan-400 font-mono">CONNECTING TO LIVE ARENA STREAM...</div>;
  }

  if (forbidden) {
    return (
      <div className="mx-auto max-w-md py-16 text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/40 bg-red-500/15 text-red-400">
          <Lock className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-black text-white">Results & Rankings Locked</h1>
        <p className="text-sm text-slate-400">
          Players cannot access the Admin Live Window. Only the Arena Admin can view live rankings and scores.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/" className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300">
            Back to Game
          </Link>
          <Link href="/admin/login" className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white">
            Admin Login
          </Link>
        </div>
      </div>
    );
  }

  const finishedCount = leaders.filter((l) => l.p1_submitted).length;
  const top3 = leaders.slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      {/* Top Live Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-cyan-500/40 bg-[#0b1124]/95 p-6 glow-blue">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <Award className="h-6 w-6 text-amber-400" /> Admin Live Results & Ranks
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-0.5 text-[11px] font-black uppercase text-emerald-300">
              <Radio className="h-3 w-3 animate-pulse" /> LIVE
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Auto-syncing every 2 seconds • Last update: <span className="font-mono text-cyan-300">{lastUpdated}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 flex items-center gap-2">
            <Users className="h-4 w-4 text-cyan-400" />
            <span>{leaders.length} Players</span>
            <span className="text-slate-500">•</span>
            <span className="text-emerald-400">{finishedCount} Finished</span>
          </div>
          <a
            href="/api/admin?export=csv"
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            <Download className="h-4 w-4" /> Export CSV
          </a>
        </div>
      </div>

      {/* Top 3 Winning Celebration Podium */}
      <AnimatePresence>
        {showCelebration && top3.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            className="relative overflow-hidden rounded-3xl border border-amber-500/50 bg-gradient-to-b from-[#1e1132]/95 via-[#0b1124]/95 to-[#070b18]/95 p-8 text-center space-y-6 glow-gold"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 border border-amber-400/40 px-4 py-1 text-xs font-black uppercase tracking-widest text-amber-300">
              <Sparkles className="h-4 w-4 animate-spin" /> Top 3 Champions Celebration
            </div>

            <div className="grid gap-5 md:grid-cols-3 items-end pt-2">
              {top3.map((player, idx) => (
                <motion.div
                  key={player.id}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.15 }}
                  className={`rounded-2xl border p-6 flex flex-col items-center space-y-3 ${
                    idx === 0
                      ? "border-amber-400 bg-amber-500/15 md:order-2 md:-translate-y-4 shadow-[0_0_30px_rgba(245,158,11,0.3)]"
                      : idx === 1
                      ? "border-cyan-400/60 bg-cyan-500/10 md:order-1"
                      : "border-purple-400/60 bg-purple-500/10 md:order-3"
                  }`}
                >
                  {idx === 0 ? (
                    <Crown className="h-9 w-9 text-amber-400 animate-bounce" />
                  ) : (
                    <Trophy className={`h-7 w-7 ${idx === 1 ? "text-cyan-400" : "text-purple-400"}`} />
                  )}
                  <CartoonAvatar avatar={player.avatar} size={64} />
                  <div>
                    <div className="text-xs font-black uppercase tracking-widest text-slate-400">Rank #{idx + 1}</div>
                    <div className="text-lg font-black text-white">{player.name}</div>
                    <div className="text-xs font-mono text-cyan-300">{player.commander_id}</div>
                  </div>
                  <div className="text-2xl font-black text-amber-300 font-mono">{player.total_points} pts</div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Ranked Table with Smooth Rank-Up Animations */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0b1124]/95">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-900/90 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-4 py-3.5">Rank</th>
              <th className="px-4 py-3.5">Player</th>
              <th className="px-4 py-3.5">Live Progress</th>
              <th className="px-4 py-3.5">Level 1</th>
              <th className="px-4 py-3.5">Level 2</th>
              <th className="px-4 py-3.5">Level 3</th>
              <th className="px-4 py-3.5">Total Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {leaders.map((l, i) => {
              const climbed = rankUpIds[l.id];
              return (
                <motion.tr
                  layout
                  key={l.id}
                  transition={{ type: "spring", stiffness: 350, damping: 30 }}
                  className={`transition-colors ${
                    climbed ? "bg-emerald-500/20" : "hover:bg-white/5"
                  }`}
                >
                  <td className="px-4 py-3 font-mono font-black text-amber-400">
                    <div className="flex items-center gap-1.5">
                      {i === 0 ? (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Trophy className="h-4 w-4" /> #1
                        </span>
                      ) : (
                        `#${i + 1}`
                      )}
                      {climbed && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 animate-bounce">
                          <ArrowUp className="h-3 w-3" /> UP
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <CartoonAvatar avatar={l.avatar} size={38} />
                      <div>
                        <div className="font-bold text-white">{l.name}</div>
                        <div className="text-[11px] font-mono text-cyan-400">{l.commander_id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="w-32 space-y-1">
                      <div className="flex justify-between text-[11px] font-mono">
                        <span className={l.p1_submitted ? "text-emerald-400 font-bold" : "text-slate-300"}>
                          {l.p1_submitted ? "Completed" : `${l.p1_answered}/25 Qs`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            l.p1_submitted ? "bg-emerald-400" : "bg-cyan-400"
                          }`}
                          style={{ width: `${Math.min(100, Math.round((l.p1_answered / 25) * 100))}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-300">{l.phase1_score}</td>
                  <td className="px-4 py-3 font-mono text-slate-300">{l.phase2_score}</td>
                  <td className="px-4 py-3 font-mono text-slate-300">{l.phase3_score}</td>
                  <td className="px-4 py-3 font-mono text-base font-black text-cyan-400">{l.total_points} pts</td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
