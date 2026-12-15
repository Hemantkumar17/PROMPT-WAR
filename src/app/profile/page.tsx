"use client";

import { useEffect, useState } from "react";
import { Shield, Award, Package, User } from "lucide-react";

export default function ProfilePage() {
  const [data, setData] = useState<{
    user: Record<string, unknown>;
    inventory: Array<{ item_code: string; quantity: number }>;
  } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d));
  }, []);

  if (!data?.user) return <div className="py-20 text-center text-slate-400">Please log in to view your Commander Profile.</div>;

  const u = data.user;
  const badges: string[] = JSON.parse(String(u.badges || "[]"));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-cyan-500/30 bg-[#0b1124] p-8 flex items-center gap-6">
        <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center">
          <User className="h-10 w-10 text-white" />
        </div>
        <div>
          <h1 className="text-3xl font-black text-white">{String(u.name)}</h1>
          <p className="text-sm font-mono text-cyan-400">{String(u.commander_id)} • {String(u.college)}</p>
          <p className="text-xs text-slate-400 mt-1">Avatar: {String(u.avatar)} • Level {String(u.level)}</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-[#0b1124] p-6 space-y-3">
          <h2 className="font-bold text-white flex items-center gap-2">
            <Package className="h-4 w-4 text-purple-400" /> Tactical Inventory
          </h2>
          {data.inventory.length === 0 ? (
            <p className="text-sm text-slate-500">No tactical items in inventory.</p>
          ) : (
            data.inventory.map((it) => (
              <div key={it.item_code} className="flex justify-between rounded-lg bg-slate-900 px-3 py-2 text-sm">
                <span className="uppercase font-semibold text-slate-200">{it.item_code}</span>
                <span className="font-mono text-cyan-400">x{it.quantity}</span>
              </div>
            ))
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b1124] p-6 space-y-3">
          <h2 className="font-bold text-white flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-400" /> Earned Badges
          </h2>
          <div className="flex flex-wrap gap-2">
            {badges.length === 0 ? (
              <p className="text-sm text-slate-500">No badges yet.</p>
            ) : (
              badges.map((b, i) => (
                <span key={i} className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
                  <Shield className="inline h-3 w-3 mr-1" />
                  {b}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
