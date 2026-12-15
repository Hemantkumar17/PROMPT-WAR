"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Crown, Trophy, Sparkles } from "lucide-react";

interface Finalist {
  id: number;
  name: string;
  commander_id: string;
  college: string;
  total_points: number;
  coins: number;
}

export default function ChampionPage() {
  const [top3, setTop3] = useState<Finalist[]>([]);

  useEffect(() => {
    fetch("/api/leaderboard")
      .then((r) => r.json())
      .then((d) => setTop3((d.leaders || []).slice(0, 3)));
  }, []);

  const champion = top3[0];

  return (
    <div className="mx-auto max-w-4xl space-y-10 py-6 pb-16 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6 }}
        className="rounded-3xl border border-amber-500/50 bg-gradient-to-b from-[#1a1025] via-[#0b1124] to-[#050814] p-10 space-y-4 glow-gold"
      >
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/20 border border-amber-400/50">
          <Crown className="h-11 w-11 text-amber-400 animate-bounce" />
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-4 py-1 text-xs font-black uppercase tracking-widest text-amber-300">
          <Sparkles className="h-3.5 w-3.5" /> PROMPT WAR GRAND CHAMPION
        </div>
        {champion ? (
          <>
            <h1 className="text-4xl sm:text-5xl font-black text-white">{champion.name}</h1>
            <p className="text-sm font-mono text-cyan-400">
              {champion.commander_id} • {champion.college}
            </p>
            <p className="text-2xl font-black text-amber-400">
              {champion.total_points} Points • {champion.coins} Coins
            </p>
          </>
        ) : (
          <p className="text-slate-400">Awaiting final standings...</p>
        )}
      </motion.div>

      {/* Podium */}
      <div className="grid gap-6 md:grid-cols-3 items-end">
        {top3.map((f, idx) => (
          <div
            key={f.id}
            className={`rounded-2xl border p-6 space-y-2 ${
              idx === 0
                ? "border-amber-500/50 bg-amber-500/10 md:order-2 md:-translate-y-4"
                : idx === 1
                ? "border-cyan-500/40 bg-cyan-500/5 md:order-1"
                : "border-purple-500/40 bg-purple-500/5 md:order-3"
            }`}
          >
            <Trophy
              className={`h-8 w-8 mx-auto ${
                idx === 0 ? "text-amber-400" : idx === 1 ? "text-cyan-400" : "text-purple-400"
              }`}
            />
            <div className="text-xs font-black uppercase tracking-widest text-slate-400">Rank #{idx + 1}</div>
            <div className="text-lg font-bold text-white">{f.name}</div>
            <div className="text-xs font-mono text-slate-400">{f.commander_id}</div>
            <div className="text-xl font-black text-cyan-300">{f.total_points} pts</div>
          </div>
        ))}
      </div>
    </div>
  );
}
