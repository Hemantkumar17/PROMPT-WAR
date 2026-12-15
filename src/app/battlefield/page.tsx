"use client";

import { useEffect, useState } from "react";
import { Map, Flag, ShieldCheck } from "lucide-react";

interface Territory {
  id: number;
  name: string;
  sector: string;
  bonus_points: number;
  energy_cost: number;
  owner_name: string | null;
  owner_commander_id: string | null;
  color: string;
}

export default function BattlefieldPage() {
  const [territories, setTerritories] = useState<Territory[]>([]);
  const [msg, setMsg] = useState("");

  async function loadMap() {
    const res = await fetch("/api/territories");
    const d = await res.json();
    setTerritories(d.territories || []);
  }

  useEffect(() => {
    loadMap();
  }, []);

  async function capture(id: number) {
    setMsg("");
    const res = await fetch("/api/territories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ territoryId: id }),
    });
    const d = await res.json();
    setMsg(d.message || d.error || "");
    await loadMap();
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="rounded-2xl border border-cyan-500/30 bg-[#0b1124] p-6">
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <Map className="h-6 w-6 text-cyan-400" /> Futuristic Battlefield Map
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Spend earned coins/energy to capture sectors and earn bonus territory points.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-200">{msg}</div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {territories.map((t) => (
          <div
            key={t.id}
            className="rounded-2xl border border-slate-800 bg-[#0b1124] p-5 space-y-4 relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t.sector}</span>
              <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-xs font-mono font-bold text-cyan-300">
                +{t.bonus_points} pts
              </span>
            </div>
            <h2 className="text-lg font-bold text-white">{t.name}</h2>
            <div className="text-xs text-slate-400">
              {t.owner_name ? (
                <span className="text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> Controlled by {t.owner_commander_id}
                </span>
              ) : (
                <span className="text-slate-500">Unclaimed Sector</span>
              )}
            </div>
            <button
              onClick={() => capture(t.id)}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20 transition"
            >
              <Flag className="h-3.5 w-3.5" /> Capture ({t.energy_cost} Coins)
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
