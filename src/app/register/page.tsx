"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus, Shield } from "lucide-react";

const AVATARS = [
  { id: "cyber-knight", label: "Cyber Knight", color: "from-cyan-500 to-blue-600" },
  { id: "neural-phantom", label: "Neural Phantom", color: "from-purple-500 to-indigo-600" },
  { id: "quantum-viper", label: "Quantum Viper", color: "from-emerald-500 to-teal-600" },
  { id: "neon-valkyrie", label: "Neon Valkyrie", color: "from-amber-500 to-orange-600" },
  { id: "shadow-ronin", label: "Shadow Ronin", color: "from-red-500 to-rose-600" },
];

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", college: "", avatar: "cyber-knight" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="rounded-2xl border border-cyan-500/30 bg-[#0b1124]/95 p-8 space-y-6 glow-blue">
        <div className="text-center space-y-1">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
            <UserPlus className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-black text-white">Commander Registration</h1>
          <p className="text-xs text-slate-400">Receive your unique Commander ID & 100 starter coins</p>
        </div>

        {error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              placeholder="Aarav Sharma"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">College Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              placeholder="aarav@college.edu"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">College / Institute</label>
            <input
              type="text"
              value={form.college}
              onChange={(e) => setForm({ ...form, college: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              placeholder="MIT Tech"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-2">Select Commander Avatar</label>
            <div className="grid grid-cols-5 gap-2">
              {AVATARS.map((av) => (
                <button
                  type="button"
                  key={av.id}
                  onClick={() => setForm({ ...form, avatar: av.id })}
                  className={`flex flex-col items-center rounded-lg border p-2 transition ${
                    form.avatar === av.id ? "border-cyan-400 bg-cyan-500/15" : "border-slate-800 bg-slate-900"
                  }`}
                >
                  <div className={`h-7 w-7 rounded-full bg-gradient-to-br ${av.color} flex items-center justify-center`}>
                    <Shield className="h-3.5 w-3.5 text-white" />
                  </div>
                  <span className="mt-1 text-[9px] text-slate-300 text-center leading-tight">{av.label.split(" ")[0]}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-500/25 hover:opacity-90 disabled:opacity-50"
          >
            {loading ? "Enlisting..." : "Enter the Arena"}
          </button>
        </form>

        <p className="text-center text-xs text-slate-400">
          Already enlisted?{" "}
          <Link href="/login" className="text-cyan-400 font-semibold hover:underline">
            Commander Login
          </Link>
        </p>
      </div>
    </div>
  );
}
