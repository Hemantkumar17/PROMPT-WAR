"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Swords, Trophy, Coins, Zap, Shield, MapPin, Award, Lock, ChevronRight } from "lucide-react";

interface UserData {
  id: number;
  name: string;
  commander_id: string;
  avatar: string;
  college: string;
  xp: number;
  level: number;
  coins: number;
  total_points: number;
  phase1_score: number;
  phase2_score: number;
  phase3_score: number;
  qualified_phase2: number;
  qualified_phase3: number;
  badges: string;
  role: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserData | null>(null);
  const [config, setConfig] = useState<{ active_phase: number; is_paused: number } | null>(null);
  const [territories, setTerritories] = useState<Array<{ id: number; name: string; sector: string; bonus_points: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => {
        if (!r.ok) {
          router.push("/login");
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (d) {
          setUser(d.user);
          setConfig(d.config);
          setTerritories(d.territories || []);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  if (loading) return <div className="py-20 text-center text-cyan-400 font-mono">Loading Command Deck...</div>;
  if (!user) return null;

  const badges: string[] = JSON.parse(user.badges || "[]");
  const xpProgress = user.xp % 100;

  return (
    <div className="space-y-8">
      {/* Top Commander Banner */}
      <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-[#0b1124] to-[#130d2a] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 glow-blue">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center shadow-lg">
            <Shield className="h-8 w-8 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black text-white">{user.name}</h1>
              <span className="rounded-md bg-cyan-500/20 border border-cyan-500/40 px-2 py-0.5 text-xs font-mono font-bold text-cyan-300">
                {user.commander_id}
              </span>
            </div>
            <p className="text-sm text-slate-400">
              {user.college} • Level {user.level} Commander
            </p>
            <div className="mt-2 w-48 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-cyan-400 to-purple-500" style={{ width: `${xpProgress}%` }} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3">
            <Trophy className="h-4 w-4 text-cyan-400 mx-auto mb-1" />
            <div className="text-xl font-black text-white">{user.total_points}</div>
            <div className="text-[10px] uppercase text-slate-400">Total Points</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3">
            <Coins className="h-4 w-4 text-amber-400 mx-auto mb-1" />
            <div className="text-xl font-black text-amber-300">{user.coins}</div>
            <div className="text-[10px] uppercase text-slate-400">Coins</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3">
            <Zap className="h-4 w-4 text-purple-400 mx-auto mb-1" />
            <div className="text-xl font-black text-purple-300">{user.xp}</div>
            <div className="text-[10px] uppercase text-slate-400">XP</div>
          </div>
        </div>
      </div>

      {/* Active Phase Entry Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Swords className="h-5 w-5 text-cyan-400" /> Battle Phases
          </h2>
          {config?.is_paused === 1 && (
            <span className="rounded-full bg-red-500/20 border border-red-500/40 px-3 py-1 text-xs font-bold text-red-300">
              COMPETITION PAUSED BY ADMIN
            </span>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {/* Phase 1 */}
          <div className="rounded-2xl border border-cyan-500/30 bg-[#0b1124] p-6 flex flex-col justify-between space-y-4">
            <div>
              <span className="text-xs font-black text-cyan-400">PHASE 1 • MCQ</span>
              <h3 className="text-lg font-bold text-white mt-1">Knowledge Battle</h3>
              <p className="text-xs text-slate-400 mt-1">Randomized MCQs. Top 50% qualify for Phase 2.</p>
              <p className="text-sm font-mono text-cyan-300 mt-3">Your Score: {user.phase1_score} pts</p>
            </div>
            <Link
              href="/phase1"
              className="flex items-center justify-center gap-2 rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400 transition"
            >
              Enter Phase 1 <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Phase 2 */}
          <div className="rounded-2xl border border-purple-500/30 bg-[#0b1124] p-6 flex flex-col justify-between space-y-4">
            <div>
              <span className="text-xs font-black text-purple-400">PHASE 2 • PRACTICAL</span>
              <h3 className="text-lg font-bold text-white mt-1">Skill Battle</h3>
              <p className="text-xs text-slate-400 mt-1">Code, Debug, Output, SQL & AI Prompt. Top 3 advance.</p>
              <p className="text-sm font-mono text-purple-300 mt-3">Your Score: {user.phase2_score} pts</p>
            </div>
            {user.qualified_phase2 === 1 || user.role === "admin" ? (
              <Link
                href="/phase2"
                className="flex items-center justify-center gap-2 rounded-xl bg-purple-600 py-2.5 text-sm font-bold text-white hover:bg-purple-500 transition"
              >
                Enter Phase 2 <ChevronRight className="h-4 w-4" />
              </Link>
            ) : (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-semibold text-slate-500">
                <Lock className="h-4 w-4" /> Qualify in Phase 1
              </div>
            )}
          </div>

          {/* Phase 3 */}
          <div className="rounded-2xl border border-amber-500/40 bg-[#0b1124] p-6 flex flex-col justify-between space-y-4">
            <div>
              <span className="text-xs font-black text-amber-400">PHASE 3 • FINALS</span>
              <h3 className="text-lg font-bold text-white mt-1">Total War: Prompt Battle</h3>
              <p className="text-xs text-slate-400 mt-1">Top 3 Finalists. Strictly 2 prompt attempts per challenge.</p>
              <p className="text-sm font-mono text-amber-300 mt-3">Your Score: {user.phase3_score} pts</p>
            </div>
            {user.qualified_phase3 === 1 || user.role === "admin" ? (
              <Link
                href="/phase3"
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-red-500 py-2.5 text-sm font-bold text-white hover:opacity-90 transition"
              >
                Enter Total War <ChevronRight className="h-4 w-4" />
              </Link>
            ) : (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-semibold text-slate-500">
                <Lock className="h-4 w-4" /> Top 3 Finalists Only
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Territories & Badges */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-[#0b1124] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white flex items-center gap-2">
              <MapPin className="h-4 w-4 text-cyan-400" /> Captured Territories ({territories.length})
            </h3>
            <Link href="/battlefield" className="text-xs text-cyan-400 hover:underline">
              Open Map →
            </Link>
          </div>
          {territories.length === 0 ? (
            <p className="text-sm text-slate-500">No territories captured yet. Visit the Battlefield Map!</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {territories.map((t) => (
                <span key={t.id} className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300">
                  {t.name} (+{t.bonus_points} pts)
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b1124] p-6 space-y-4">
          <h3 className="font-bold text-white flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-400" /> Badges & Achievements
          </h3>
          {badges.length === 0 ? (
            <p className="text-sm text-slate-500">Complete challenges to unlock Commander badges.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {badges.map((b, i) => (
                <span key={i} className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300">
                  ★ {b}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
