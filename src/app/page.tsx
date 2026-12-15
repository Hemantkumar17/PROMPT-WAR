"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Swords, ChevronRight, Flame, ShieldAlert, Zap, Terminal, BrainCircuit, ArrowLeft } from "lucide-react";
import { soundEngine } from "@/lib/sound";
import CartoonAvatar from "@/components/CartoonAvatar";

const AVATARS = [
  { id: "avatar-1", label: "Ace" },
  { id: "avatar-2", label: "VR" },
  { id: "avatar-3", label: "Cyber" },
  { id: "avatar-4", label: "Neko" },
  { id: "avatar-5", label: "Bot" },
  { id: "avatar-6", label: "DJ" },
  { id: "avatar-7", label: "Elf" },
  { id: "avatar-8", label: "Shadow" },
  { id: "avatar-9", label: "Sunny" },
  { id: "avatar-10", label: "Neon" },
];

export default function GameEntryPage() {
  const router = useRouter();
  const [activePhase, setActivePhase] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showLevelGate, setShowLevelGate] = useState(false);
  const [loadStage, setLoadStage] = useState("INITIALIZING ARENA...");
  const [initError, setInitError] = useState("");

  // Admin gate login state
  const [adminUser, setAdminUser] = useState("");
  const [adminPass, setAdminPass] = useState("");
  const [adminErr, setAdminErr] = useState("");

  // Player registration state
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadGate() {
    setInitError("");
    setLoadStage("CONNECTING SERVER...");
    try {
      const [cfgRes, meRes] = await Promise.all([
        fetch("/api/config", { cache: "no-store", signal: AbortSignal.timeout(8000) }),
        fetch("/api/auth/me", { cache: "no-store", signal: AbortSignal.timeout(8000) }),
      ]);
      if (!cfgRes.ok) {
        throw new Error(`Server configuration error (${cfgRes.status})`);
      }
      setLoadStage("LOADING GAME...");
      const cfg = await cfgRes.json();
      const urlSelect = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("select") === "1";
      const tabUnlocked = typeof window !== "undefined" && sessionStorage.getItem("pw_level_unlocked") === "1";
      if (urlSelect || !tabUnlocked) {
        setShowLevelGate(true);
      }
      setActivePhase(cfg.active_phase ?? 0);
      if (meRes.ok) {
        const me = await meRes.json();
        setIsAdmin(me?.user?.role === "admin");
      } else {
        setIsAdmin(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to connect to arena server";
      setInitError(msg);
    }
  }

  useEffect(() => {
    loadGate();
  }, []);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setAdminErr("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: adminUser, password: adminPass, expectedRole: "admin" }),
    });
    const d = await res.json();
    if (!res.ok) {
      setAdminErr(d.error || "Invalid admin credentials");
    } else {
      setIsAdmin(true);
      setAdminUser("");
      setAdminPass("");
    }
  }

  async function chooseLevel(level: number) {
    soundEngine.playLevelUp();
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_active_phase", phase: level }),
    });
    if (res.ok) {
      sessionStorage.setItem("pw_level_unlocked", "1");
      setName("");
      setAvatar("");
      setError("");
      setActivePhase(level);
      setShowLevelGate(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Please enter your player name.");
      return;
    }
    if (!avatar) {
      setError("Please select an avatar before starting.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, avatar }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      soundEngine.playLevelUp();
      const targetLevel = activePhase && activePhase >= 1 && activePhase <= 3 ? activePhase : 1;
      router.push(`/phase${targetLevel}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  if (initError) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="rounded-2xl border border-red-500/40 bg-[#0b1124]/95 p-8 max-w-md space-y-4">
          <div className="text-red-400 font-bold text-lg">Arena Connection Failed</div>
          <p className="text-sm text-slate-300">{initError}</p>
          <button
            onClick={loadGate}
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-6 py-2.5 text-sm font-bold text-white hover:opacity-90"
          >
            RETRY
          </button>
        </div>
      </div>
    );
  }

  if (activePhase === null) {
    return <div className="min-h-[calc(100vh-80px)] flex items-center justify-center text-cyan-400 font-mono">{loadStage}</div>;
  }

  // STAGE 0: ADMIN LEVEL SELECTION GATE (Before Home Screen opens)
  if (activePhase === 0 || showLevelGate) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-2xl rounded-3xl border border-red-500/40 bg-[#0b1124]/95 p-8 sm:p-10 space-y-6 glow-red shadow-2xl text-center"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-red-400">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-white">Select Competition Level</h1>
            <p className="text-sm text-slate-400 mt-1">
              Admin must choose Level 1, Level 2, or Level 3 to open the Home Screen for players.
            </p>
          </div>

          {isAdmin ? (
            <div className="grid gap-4 sm:grid-cols-3 pt-2">
              <button
                onClick={() => chooseLevel(1)}
                className="rounded-2xl border border-cyan-500/40 bg-cyan-500/10 p-6 space-y-3 hover:bg-cyan-500/20 hover:scale-105 transition"
              >
                <Zap className="h-8 w-8 text-cyan-400 mx-auto" />
                <div className="text-lg font-black text-white">Level 1</div>
                <div className="text-xs text-cyan-300">Knowledge Battle</div>
              </button>

              <button
                onClick={() => chooseLevel(2)}
                className="rounded-2xl border border-purple-500/40 bg-purple-500/10 p-6 space-y-3 hover:bg-purple-500/20 hover:scale-105 transition"
              >
                <Terminal className="h-8 w-8 text-purple-400 mx-auto" />
                <div className="text-lg font-black text-white">Level 2</div>
                <div className="text-xs text-purple-300">Skill Battle</div>
              </button>

              <button
                onClick={() => chooseLevel(3)}
                className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 space-y-3 hover:bg-amber-500/20 hover:scale-105 transition"
              >
                <BrainCircuit className="h-8 w-8 text-amber-400 mx-auto" />
                <div className="text-lg font-black text-white">Level 3</div>
                <div className="text-xs text-amber-300">Total War</div>
              </button>
            </div>
          ) : (
            <form onSubmit={handleAdminLogin} className="mx-auto max-w-sm space-y-4 text-left pt-2">
              {adminErr && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">{adminErr}</div>}
              <input
                type="text"
                required
                placeholder="Admin Username (Prompt war)"
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white focus:border-red-400 focus:outline-none"
              />
              <input
                type="password"
                required
                placeholder="Admin Password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white focus:border-red-400 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-red-600 to-amber-600 py-3 text-sm font-bold text-white hover:opacity-90"
              >
                Unlock Level Selector
              </button>
            </form>
          )}
        </motion.div>
      </div>
    );
  }

  // HOME SCREEN (Opens once Admin chooses Level 1, 2, or 3)
  return (
    <div className="min-h-[calc(100vh-80px)] flex flex-col items-center justify-center py-10 px-4 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center space-y-3 mt-4"
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-900 bg-slate-950/90 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-blue-300 shadow-md">
          <Flame className="h-3.5 w-3.5 text-blue-400" /> 3-Level Esports Arena
        </div>
        <h1 className="text-5xl sm:text-7xl font-black tracking-tight">
          <span className="bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(255,255,255,0.65)]">
            PROMPT WAR
          </span>
        </h1>
        <p className="text-lg sm:text-xl font-black text-slate-950 drop-shadow-[0_1px_6px_rgba(255,255,255,0.75)]">
          Think. Play. Attack. Defend. Conquer.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl rounded-3xl border border-cyan-500/40 bg-[#0b1124]/95 p-8 sm:p-10 space-y-6 glow-blue shadow-2xl"
      >
        {error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-6">
          <input
            type="text"
            required
            placeholder="Enter Player Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-4 text-base text-white focus:border-cyan-400 focus:outline-none"
          />

          <div className="grid grid-cols-5 gap-3">
            {AVATARS.map((av) => (
              <button
                type="button"
                key={av.id}
                onClick={() => {
                  soundEngine.playClick();
                  setAvatar(av.id);
                }}
                className={`flex flex-col items-center rounded-xl border p-2.5 transition ${
                  avatar === av.id ? "border-cyan-400 bg-cyan-500/20 scale-105" : "border-slate-800 bg-slate-900 hover:border-slate-600"
                }`}
              >
                <CartoonAvatar avatar={av.id} size={52} />
                <span className="mt-1.5 text-[11px] font-semibold text-slate-200">{av.label}</span>
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 py-4 text-base font-bold text-white shadow-lg shadow-cyan-500/25 hover:opacity-90 disabled:opacity-50"
          >
            <Swords className="h-5 w-5" />
            {loading ? "Launching..." : `Start Level ${activePhase}`}
            <ChevronRight className="h-5 w-5" />
          </button>
        </form>
      </motion.div>
    </div>
  );
}
