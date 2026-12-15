"use client";

import { useEffect, useState } from "react";
import { Trophy, RefreshCw } from "lucide-react";

interface Leader {
  id: number;
  name: string;
  commander_id: string;
  college: string;
  total_points: number;
  phase1_score: number;
  phase2_score: number;
  phase3_score: number;
  coins: number;
  qualified_phase2: number;
  qualified_phase3: number;
}

export default function LeaderboardPage() {
  const [leaders, setLeaders] = useState<Leader[]>([]);

  async function load() {
    const res = await fetch("/api/leaderboard");
    const d = await res.json();
    setLeaders(d.leaders || []);
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6 pb-16">
      <div className="flex items-center justify-between rounded-2xl border border-amber-500/30 bg-[#0b1124] p-6">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-400" /> Live Leaderboard
          </h1>
          <p className="text-xs text-slate-400 mt-1">Auto-refreshes every 10 seconds</p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0b1124]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-900/80 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3">Commander</th>
              <th className="px-4 py-3">College</th>
              <th className="px-4 py-3">P1</th>
              <th className="px-4 py-3">P2</th>
              <th className="px-4 py-3">P3</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {leaders.map((l, idx) => (
              <tr key={l.id} className="hover:bg-white/5">
                <td className="px-4 py-3 font-mono font-black text-amber-400">#{idx + 1}</td>
                <td className="px-4 py-3">
                  <div className="font-bold text-white">{l.name}</div>
                  <div className="text-xs text-cyan-400 font-mono">{l.commander_id}</div>
                </td>
                <td className="px-4 py-3 text-slate-400">{l.college}</td>
                <td className="px-4 py-3 font-mono text-slate-300">{l.phase1_score}</td>
                <td className="px-4 py-3 font-mono text-slate-300">{l.phase2_score}</td>
                <td className="px-4 py-3 font-mono text-slate-300">{l.phase3_score}</td>
                <td className="px-4 py-3 font-mono font-black text-cyan-400">{l.total_points}</td>
                <td className="px-4 py-3">
                  {l.qualified_phase3 === 1 ? (
                    <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                      Finalist
                    </span>
                  ) : l.qualified_phase2 === 1 ? (
                    <span className="rounded-full bg-purple-500/20 px-2.5 py-0.5 text-xs font-bold text-purple-300">
                      Phase 2
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-400">Phase 1</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
